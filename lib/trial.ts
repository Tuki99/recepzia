// Periodo de prueba de cada barbería: fecha de fin, días que quedan y aviso
// al admin (Telegram) cuando termina. No se apaga nada automáticamente: la
// decisión de pasar a pago, ampliar o pausar es del admin.
import "server-only";
import { prisma } from "./db";
import { settingSync } from "./settings";
import { logAudit } from "./audit";

export const DEFAULT_TRIAL_DAYS = 14;

export function trialDays(): number {
  const n = Math.trunc(Number(settingSync("billing.trialDays") || DEFAULT_TRIAL_DAYS));
  return Number.isFinite(n) && n >= 1 && n <= 365 ? n : DEFAULT_TRIAL_DAYS;
}

export function trialEndFrom(now = new Date(), days = trialDays()): Date {
  return new Date(now.getTime() + days * 86400_000);
}

/** Días naturales que quedan (0 = termina hoy, negativo = ya terminó). */
export function trialDaysLeft(endsAt: Date, now = new Date()): number {
  return Math.ceil((endsAt.getTime() - now.getTime()) / 86400_000);
}

export interface TrialBanner {
  tone: "info" | "warn" | "over";
  text: string;
}

/** Aviso para el panel del dueño: solo en prueba, y solo la última semana o vencida. */
export function trialBanner(t: { status: string; trialEndsAt: Date | null }, now = new Date()): TrialBanner | null {
  if (t.status !== "trial" || !t.trialEndsAt) return null;
  const left = trialDaysLeft(t.trialEndsAt, now);
  const date = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" }).format(t.trialEndsAt);
  if (left < 0) return { tone: "over", text: `Tu periodo de prueba terminó el ${date}. Escríbenos para seguir con Recepzia.` };
  if (left === 0) return { tone: "warn", text: "Tu periodo de prueba termina hoy. Escríbenos para seguir con Recepzia." };
  if (left <= 7) return { tone: left <= 3 ? "warn" : "info", text: `Te ${left === 1 ? "queda 1 día" : `quedan ${left} días`} de prueba (hasta el ${date}).` };
  return null;
}

/** Cron: avisa al admin una sola vez por cada prueba vencida. */
export async function runTrialChecks(now = new Date(), notify?: (text: string) => Promise<void>): Promise<number> {
  const due = await prisma.tenant.findMany({
    where: { status: "trial", trialNotified: false, trialEndsAt: { lte: now } },
    select: { id: true, name: true, slug: true, trialEndsAt: true },
  });
  let n = 0;
  for (const t of due) {
    const claimed = await prisma.tenant.updateMany({ where: { id: t.id, trialNotified: false }, data: { trialNotified: true } });
    if (claimed.count !== 1) continue;
    const text = `⏳ Ha terminado la prueba de ${t.name} (${t.slug}). Decide en el panel: pasar a Activa con su precio, ampliar la fecha o pausar.`;
    const send = notify ?? (async (x: string) => { const { notifyAdmin } = await import("./telegram"); await notifyAdmin(x); });
    await send(text).catch(() => {});
    await logAudit({ tenantId: t.id, actor: "cron", action: "trial.ended", entity: "tenant", entityId: t.id, summary: "Terminó el periodo de prueba" }).catch(() => {});
    n++;
  }
  return n;
}
