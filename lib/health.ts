// Vigilante de salud del sistema: avisa por email si algo huele a problema.
// Se ejecuta con el cron (cada 5 min) pero cada aviso sale como mucho 1 vez/24h.
import { statfsSync } from "node:fs";
import { prisma } from "./db";
import { sendMail } from "./email";

const ALERT_TO = process.env.ALERT_EMAIL || "albertogq@solunet.es";
const DAY_MS = 24 * 3600_000;

interface Check { key: string; problem: string | null }

async function backupCheck(): Promise<Check> {
  const last = await prisma.auditLog.findFirst({
    where: { action: "backup.done" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const age = last ? Date.now() - last.createdAt.getTime() : Infinity;
  return {
    key: "backup",
    problem: age > 26 * 3600_000
      ? `El último backup correcto fue hace ${last ? Math.round(age / 3600_000) + " horas" : "…nunca"}. Revisa el cron de las 04:30 en el servidor.`
      : null,
  };
}

function diskCheck(): Check {
  try {
    const s = statfsSync("/");
    const usedPct = Math.round((1 - s.bavail / s.blocks) * 100);
    return {
      key: "disk",
      problem: usedPct >= 90 ? `El disco del servidor está al ${usedPct}%. Libera espacio (docker builder prune -af) o avisa a soporte.` : null,
    };
  } catch {
    return { key: "disk", problem: null };
  }
}

async function alreadyAlerted(key: string): Promise<boolean> {
  const prev = await prisma.auditLog.findFirst({
    where: { action: `alert.${key}`, createdAt: { gte: new Date(Date.now() - DAY_MS) } },
    select: { id: true },
  });
  return !!prev;
}

/** Ejecuta los chequeos y envía como mucho un email por problema y día. */
export async function runHealthChecks(): Promise<{ alerts: string[] }> {
  const checks = [await backupCheck(), diskCheck()];
  const alerts: string[] = [];
  for (const c of checks) {
    if (!c.problem || (await alreadyAlerted(c.key))) continue;
    // Doble canal: Telegram (si está vinculado) y email (si el SMTP funciona).
    const { getSetting } = await import("./settings");
    const tgChat = await getSetting("telegram.chatId");
    let delivered = false;
    if (tgChat) {
      const { sendTelegram } = await import("./telegram");
      const r = await sendTelegram(tgChat, `⚠️ Ruby — ${c.problem}`).catch(() => ({ ok: false }));
      delivered = delivered || !!r.ok;
    }
    const mail = await sendMail({
      to: ALERT_TO,
      subject: `⚠️ Ruby — aviso de ${c.key === "backup" ? "backups" : "disco"}`,
      html: `<p>${c.problem}</p><p style="color:#6B7A88;font-size:13px">Aviso automático de Ruby (ruby.recepzia.com). Máximo un aviso al día por tema.</p>`,
      text: c.problem,
    }).catch(() => ({ ok: false }));
    delivered = delivered || !!mail.ok;
    // El marcador solo si ALGÚN canal entregó — salvo que no haya ninguno
    // configurado (entonces se marca igual para no reintentar a ciegas cada 5 min).
    const anyChannel = !!tgChat || !!process.env.SMTP_HOST || !!(await getSetting("smtp.host"));
    if (!delivered && anyChannel) continue;
    alerts.push(c.key);
    await prisma.auditLog.create({
      data: { tenantId: null, actor: "cron", action: `alert.${c.key}`, entity: "system", entityId: c.key, summary: c.problem.slice(0, 180) },
    }).catch(() => {});
  }
  return { alerts };
}
