// Ruby — resumen diario por WhatsApp al dueño. El barbero no mira paneles:
// cada noche recibe en su móvil qué pasó hoy y qué le espera mañana, con el
// dinero que Ruby le recuperó (el argumento de venta, repetido a diario).
// Nota: hasta tener plantilla de Meta aprobada, el envío es best-effort
// (llega si el dueño escribió a Ruby en las últimas 24h; si no, 131047).
import "server-only";
import type { TenantDb } from "./tenant-db";
import { ymdInTz, dayBoundsTz, addDaysYmd, hourInTz } from "./dates";
import { sendWa, sendWaTemplate } from "./wa/send";
import { logAudit } from "./audit";
import { eur, fmtTime } from "./constants";
import { prisma } from "./db";
import { parseTemplates } from "./tenant";
import { botNameOf } from "./receptionist";

export async function buildDigest(db: TenantDb, tenantName: string, tz: string, now = new Date(), botName = "Ruby"): Promise<string> {
  const today = ymdInTz(now, tz);
  const { start, end } = dayBoundsTz(today, tz);
  const tomorrow = addDaysYmd(today, 1);
  const { start: tStart, end: tEnd } = dayBoundsTz(tomorrow, tz);

  const [todays, recovered, tomorrows, waiting] = await Promise.all([
    db.booking.findMany({ where: { startAt: { gte: start, lt: end } }, select: { status: true, priceCents: true } }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: start, lt: end } } }),
    db.booking.findMany({ where: { startAt: { gte: tStart, lt: tEnd }, status: { in: ["pending", "confirmed"] } }, orderBy: { startAt: "asc" }, select: { startAt: true } }),
    db.waitlist.count({ where: { status: "waiting" } }),
  ]);

  const active = todays.filter((b) => b.status !== "cancelled");
  const completed = todays.filter((b) => b.status === "completed");
  const noShows = todays.filter((b) => b.status === "no_show").length;
  const dayEur = completed.reduce((s, b) => s + b.priceCents, 0);

  const lines = [`🌙 *Resumen de hoy en ${tenantName}*`];
  lines.push(`📅 ${active.length} ${active.length === 1 ? "cita" : "citas"} (${completed.length} completadas${noShows ? `, ${noShows} no-show` : ""})`);
  if (completed.length) lines.push(`💶 ${eur(dayEur)} € facturados`);
  if (recovered._count > 0) lines.push(`💰 ${botName} te recuperó ${recovered._count} ${recovered._count === 1 ? "hueco" : "huecos"} (${eur(recovered._sum.priceCents ?? 0)} €) que se habrían perdido`);
  if (tomorrows.length) {
    lines.push(`🌅 Mañana: ${tomorrows.length} ${tomorrows.length === 1 ? "cita" : "citas"}, la primera a las ${fmtTime(tomorrows[0].startAt)}`);
  } else {
    lines.push(`🌅 Mañana: sin citas aún — ${botName} sigue pendiente del WhatsApp`);
  }
  if (waiting > 0) lines.push(`📋 ${waiting} ${waiting === 1 ? "cliente espera" : "clientes esperan"} hueco en la lista`);
  return lines.join("\n");
}

/**
 * Envía el resumen si toca (hora local >= digestHour) y aún no se envió hoy.
 * CAS sobre lastDigestDay: aunque el cron solape o el envío falle, no se
 * duplica ni se reintenta en bucle (mejor un resumen perdido que tres).
 */
export async function runDailyDigest(
  db: TenantDb,
  tenant: { id: string; name: string; timezone: string; digestEnabled: boolean; digestPhone: string; digestHour: number; lastDigestDay: string; telegramChatId?: string; botName?: string; vertical?: string },
  now = new Date()
): Promise<boolean> {
  if (!tenant.digestEnabled) return false;
  if (!tenant.digestPhone.trim() && !(tenant.telegramChatId || "").trim()) return false;
  const tz = tenant.timezone || "Europe/Madrid";
  const today = ymdInTz(now, tz);
  if (tenant.lastDigestDay === today) return false;
  if (hourInTz(now, tz) < tenant.digestHour) return false;

  const claimed = await prisma.tenant.updateMany({
    where: { id: tenant.id, lastDigestDay: { not: today } },
    data: { lastDigestDay: today },
  });
  if (claimed.count !== 1) return false; // otra ejecución lo reclamó

  try {
    const text = await buildDigest(db, tenant.name, tz, now, botNameOf(tenant));
    // Telegram primero si está vinculado: sin ventanas de 24h ni plantillas.
    let tgOk = false;
    if ((tenant.telegramChatId || "").trim()) {
      const { sendTelegram } = await import("./telegram");
      const r = await sendTelegram(tenant.telegramChatId!, text.replace(/\*/g, "")).catch(() => ({ ok: false }));
      tgOk = !!r.ok;
    }
    if (!tenant.digestPhone.trim()) {
      // Sin WhatsApp de respaldo: el resultado de Telegram ES el resultado.
      await logAudit({
        tenantId: tenant.id, actor: "Ruby", action: tgOk ? "digest.sent" : "digest.failed",
        entity: "tenant", entityId: tenant.id,
        summary: tgOk ? `Resumen diario enviado por Telegram (${today})` : "No se pudo enviar el resumen por Telegram — revisa la vinculación en Ajustes",
      });
      return tgOk;
    }
    // Con plantilla aprobada, el resumen llega SIEMPRE (también en frío). Los
    // parámetros de plantilla no admiten saltos de línea → versión compacta.
    const row = await prisma.tenant.findUnique({ where: { id: tenant.id }, select: { templates: true } });
    const digestTpl = parseTemplates(row?.templates ?? "{}").digest;
    if (digestTpl) {
      const flat = text.split("\n").slice(1).join(" · ").replace(/\*/g, "");
      await sendWaTemplate(tenant.id, tenant.digestPhone, digestTpl, [tenant.name, flat], text, { meta: { digest: today } });
    } else {
      await sendWa(tenant.id, tenant.digestPhone, text, { kind: "system", meta: { digest: today } });
    }
    await logAudit({ tenantId: tenant.id, actor: "Ruby", action: "digest.sent", entity: "tenant", entityId: tenant.id, summary: `Resumen diario enviado (${today})` });
    return true;
  } catch (e) {
    // Típico: 131047 (el dueño no tiene la ventana de 24h abierta). No
    // revertimos el CAS: reintentarlo cada 5 min sería spamear el error.
    console.error(`digest: fallo enviando el resumen diario (tenant ${tenant.id})`, e);
    await logAudit({ tenantId: tenant.id, actor: "Ruby", action: "digest.failed", entity: "tenant", entityId: tenant.id, summary: "No se pudo enviar el resumen diario — escribe 'hola' a tu asistente desde tu móvil para abrir la ventana de WhatsApp" });
    return false;
  }
}
