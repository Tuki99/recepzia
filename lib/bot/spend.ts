// Ruby — tope diario de la capa de IA del bot de WhatsApp.
// Cuenta RUNS de agente (1 mensaje entrante procesado por IA = 1 run) por
// tenant y día. Al superar el límite, el bot degrada a reglas hasta el día
// siguiente — el servicio nunca se corta, solo se vuelve menos listo.
import "server-only";
import { prisma } from "../db";
import { settingSync } from "../settings";
import type { AgentResult } from "../ai/llm";

function todayKey(tz: string): string {
  // "YYYY-MM-DD" en la TZ del tenant (en-CA da ISO date directamente)
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function dailyLimit(): number {
  const n = Number(settingSync("ai.bot.dailyLimit"));
  return Number.isFinite(n) && n > 0 ? n : 200;
}

/**
 * Reserva un run del presupuesto del día. Devuelve false si el tope ya está
 * agotado (el llamante degrada a reglas). Upsert + increment atómico: dos
 * webhooks concurrentes no pueden colarse por la misma ranura.
 */
export async function checkBudget(tenantId: string, tz = "Europe/Madrid", limit?: number): Promise<boolean> {
  if (limit == null) {
    // Tope del tenant si lo tiene fijado el admin; si no, el global.
    const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { botDailyLimit: true } }).catch(() => null);
    limit = t?.botDailyLimit != null && t.botDailyLimit >= 0 ? t.botDailyLimit : dailyLimit();
  }
  const day = todayKey(tz);
  const row = await prisma.botDailyUsage.upsert({
    where: { tenantId_day: { tenantId, day } },
    create: { tenantId, day, runs: 1 },
    update: { runs: { increment: 1 } },
  });
  if (row.runs === limit + 1) {
    console.warn(`bot-ia: tope diario alcanzado (${limit} runs) para tenant ${tenantId} — degradando a reglas hasta mañana`);
    const { recordIncident } = await import("../incidents");
    await recordIncident(tenantId, "ai_budget", `Se agotó el límite diario de IA (${limit} respuestas). Hasta mañana el asistente contesta con respuestas básicas.`);
  }
  return row.runs <= limit;
}

/** Acumula los tokens reales del run (auditoría de coste; no bloquea nada). */
export async function recordUsage(tenantId: string, usage: AgentResult["usage"], tz = "Europe/Madrid"): Promise<void> {
  if (!usage) return;
  const day = todayKey(tz);
  await prisma.botDailyUsage
    .upsert({
      where: { tenantId_day: { tenantId, day } },
      create: { tenantId, day, runs: 0, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, cacheReadTokens: usage.cacheReadInputTokens },
      update: {
        inputTokens: { increment: usage.inputTokens },
        outputTokens: { increment: usage.outputTokens },
        cacheReadTokens: { increment: usage.cacheReadInputTokens },
      },
    })
    .catch((e) => console.error(`bot-ia: fallo registrando uso (tenant ${tenantId})`, e));
}
