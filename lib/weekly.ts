// Ruby — informe semanal al dueño. Cada lunes por la mañana, lo que hizo Ruby
// la semana anterior: chats atendidos, citas que cerró sola, huecos que
// recuperó y en cuántos euros. Es el argumento para seguir pagando la cuota,
// recordado cada semana sin que el dueño abra el panel.
import "server-only";
import type { TenantDb } from "./tenant-db";
import { ymdInTz, dayBoundsTz, addDaysYmd, hourInTz } from "./dates";
import { eur } from "./constants";
import { prisma } from "./db";
import { logAudit } from "./audit";
import { botNameOf } from "./receptionist";

/** Hora local (del negocio) a partir de la cual se envía el informe del lunes. */
export const WEEKLY_REPORT_HOUR = 9;

export interface WeeklyStats {
  from: string; // YYYY-MM-DD (lunes)
  to: string; // YYYY-MM-DD (domingo)
  chats: number;
  rubyBookings: number;
  recovered: number;
  recoveredCents: number;
  completed: number;
  revenueCents: number;
  prevRevenueCents: number;
  noShows: number;
  newClients: number;
  nextWeekBookings: number;
}

function isMonday(ymd: string): boolean {
  return new Date(`${ymd}T12:00:00Z`).getUTCDay() === 1;
}

/** Semana cerrada anterior a `now` (de lunes a domingo, en la zona del negocio). */
export async function weeklyStats(db: TenantDb, tz: string, now = new Date()): Promise<WeeklyStats> {
  const today = ymdInTz(now, tz);
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const thisMonday = addDaysYmd(today, -dow);
  const from = addDaysYmd(thisMonday, -7);
  const to = addDaysYmd(thisMonday, -1);
  const start = dayBoundsTz(from, tz).start;
  const end = dayBoundsTz(thisMonday, tz).start;
  const prevStart = dayBoundsTz(addDaysYmd(from, -7), tz).start;
  const nextEnd = dayBoundsTz(addDaysYmd(thisMonday, 7), tz).start;

  const [chatRows, rubyBookings, recovered, completed, prevCompleted, noShows, newClients, nextWeekBookings] = await Promise.all([
    db.waMessage.findMany({ where: { direction: "in", createdAt: { gte: start, lt: end } }, distinct: ["conversationId"], select: { conversationId: true } }),
    db.booking.count({ where: { source: "whatsapp", createdAt: { gte: start, lt: end } } }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: start, lt: end } } }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { status: "completed", startAt: { gte: start, lt: end } } }),
    db.booking.aggregate({ _sum: { priceCents: true }, where: { status: "completed", startAt: { gte: prevStart, lt: start } } }),
    db.booking.count({ where: { status: "no_show", startAt: { gte: start, lt: end } } }),
    db.client.count({ where: { createdAt: { gte: start, lt: end } } }),
    db.booking.count({ where: { status: { in: ["pending", "confirmed"] }, startAt: { gte: end, lt: nextEnd } } }),
  ]);

  return {
    from, to,
    chats: chatRows.length,
    rubyBookings,
    recovered: recovered._count,
    recoveredCents: recovered._sum.priceCents ?? 0,
    completed: completed._count,
    revenueCents: completed._sum.priceCents ?? 0,
    prevRevenueCents: prevCompleted._sum.priceCents ?? 0,
    noShows,
    newClients,
    nextWeekBookings,
  };
}

function shortDate(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${months[m - 1]}`;
}

/** Texto del informe (formato WhatsApp: *negrita* con un asterisco). */
export function formatWeekly(tenantName: string, s: WeeklyStats, botName = "Ruby"): string {
  const lines = [`📊 *Tu semana en ${tenantName}* (${shortDate(s.from)} – ${shortDate(s.to)})`, ""];
  lines.push(`💬 ${botName} atendió ${s.chats} ${s.chats === 1 ? "conversación" : "conversaciones"} por WhatsApp`);
  lines.push(`📅 Cerró ${s.rubyBookings} ${s.rubyBookings === 1 ? "cita" : "citas"} sin ayuda`);
  if (s.recovered > 0) lines.push(`💰 Recuperó ${s.recovered} ${s.recovered === 1 ? "hueco" : "huecos"} cancelados: *${eur(s.recoveredCents)} €* que se habrían perdido`);
  let rev = `💶 Facturado: *${eur(s.revenueCents)} €* en ${s.completed} ${s.completed === 1 ? "cita" : "citas"}`;
  if (s.prevRevenueCents > 0) {
    const pct = Math.round(((s.revenueCents - s.prevRevenueCents) / s.prevRevenueCents) * 100);
    rev += pct === 0 ? " (igual que la semana anterior)" : ` (${pct > 0 ? "+" : ""}${pct}% frente a la anterior)`;
  }
  lines.push(rev);
  if (s.newClients > 0) lines.push(`🆕 ${s.newClients} ${s.newClients === 1 ? "cliente nuevo" : "clientes nuevos"}`);
  if (s.noShows > 0) lines.push(`🚫 ${s.noShows} ${s.noShows === 1 ? "cliente no vino" : "clientes no vinieron"}`);
  lines.push("", `🗓️ Esta semana tienes ${s.nextWeekBookings} ${s.nextWeekBookings === 1 ? "cita" : "citas"} reservadas.`);
  return lines.join("\n");
}

function toHtml(text: string, botName = "Ruby"): string {
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#16202C">${text
    .split("\n")
    .map((l) => (l ? `<p style="margin:0 0 6px">${esc(l).replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")}</p>` : "<br>"))
    .join("")}<p style="margin-top:18px;color:#5A6878;font-size:13px">Recepzia · lo puedes desactivar en Ajustes → Cómo trabaja ${botName}.</p></div>`;
}

export interface WeeklyChannels {
  telegram: (chatId: string, text: string) => Promise<boolean>;
  email: (to: string, subject: string, html: string, text: string) => Promise<boolean>;
  whatsapp: (tenantId: string, phone: string, text: string) => Promise<boolean>;
}

const realChannels: WeeklyChannels = {
  telegram: async (chatId, text) => {
    const { sendTelegram } = await import("./telegram");
    return (await sendTelegram(chatId, text)).ok;
  },
  email: async (to, subject, html, text) => {
    const { sendMail } = await import("./email");
    return (await sendMail({ to, subject, html, text, fromName: "Recepzia" })).ok;
  },
  whatsapp: async (tenantId, phone, text) => {
    const { sendWa } = await import("./wa/send");
    await sendWa(tenantId, phone, text, { kind: "system", meta: { weekly: true } });
    return true;
  },
};

/**
 * Envía el informe si es lunes a partir de las 9:00 (hora del negocio) y aún
 * no se envió esta semana. CAS sobre lastWeeklyReport, como el resumen diario:
 * mejor un informe perdido que tres repetidos.
 * Canales: Telegram si está vinculado, correo a los dueños, y WhatsApp al
 * móvil del resumen diario solo si ninguno de los anteriores llegó (fuera de
 * la ventana de 24 h, WhatsApp sin plantilla falla).
 */
export async function runWeeklyReport(
  db: TenantDb,
  tenant: { id: string; name: string; timezone: string; weeklyReportEnabled: boolean; lastWeeklyReport: string; telegramChatId?: string; digestPhone: string; botName?: string; vertical?: string },
  now = new Date(),
  channels: WeeklyChannels = realChannels
): Promise<boolean> {
  if (!tenant.weeklyReportEnabled) return false;
  const tz = tenant.timezone || "Europe/Madrid";
  const today = ymdInTz(now, tz);
  if (!isMonday(today) || hourInTz(now, tz) < WEEKLY_REPORT_HOUR) return false;
  if (tenant.lastWeeklyReport === today) return false;

  const claimed = await prisma.tenant.updateMany({ where: { id: tenant.id, lastWeeklyReport: { not: today } }, data: { lastWeeklyReport: today } });
  if (claimed.count !== 1) return false;

  const stats = await weeklyStats(db, tz, now);
  const botName = botNameOf(tenant);
  const text = formatWeekly(tenant.name, stats, botName);
  const delivered: string[] = [];

  if ((tenant.telegramChatId || "").trim()) {
    if (await channels.telegram(tenant.telegramChatId!, text.replace(/\*/g, "")).catch(() => false)) delivered.push("Telegram");
  }
  const owners = await prisma.user.findMany({ where: { tenantId: tenant.id, role: "owner", active: true }, select: { email: true } });
  for (const o of owners) {
    if (!o.email.includes("@")) continue;
    const ok = await channels.email(o.email, `Tu semana en ${tenant.name}`, toHtml(text, botName), text.replace(/\*/g, "")).catch(() => false);
    if (ok) delivered.push(`correo (${o.email})`);
  }
  if (!delivered.length && tenant.digestPhone.trim()) {
    const ok = await channels.whatsapp(tenant.id, tenant.digestPhone, text).catch((e) => {
      console.error(`weekly: fallo por WhatsApp (tenant ${tenant.id})`, e);
      return false;
    });
    if (ok) delivered.push("WhatsApp");
  }

  await logAudit({
    tenantId: tenant.id, actor: "Ruby", action: delivered.length ? "weekly.sent" : "weekly.failed", entity: "tenant", entityId: tenant.id,
    summary: delivered.length ? `Informe semanal enviado por ${delivered.join(", ")}` : "No se pudo enviar el informe semanal: no hay Telegram, correo ni móvil que funcione",
  }).catch(() => {});
  return delivered.length > 0;
}
