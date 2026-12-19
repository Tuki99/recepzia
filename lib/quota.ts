// Cupo mensual de conversaciones IA por plan (decisión de Alberto, 18-dic-2026).
//
// Una conversación = un número de cliente al que la IA ha contestado de
// verdad, dentro de una ventana de 24 h desde la primera respuesta (como
// cuenta Meta). Si vuelve a escribir pasadas 24 h, es otra conversación.
// NO cuentan: las respuestas básicas (reglas) cuando la IA no está o se agotó
// el tope diario, la atención de una persona y el simulador del panel.
//
// Al 80 % y al 100 % avisa (una vez por mes y nivel) al dueño (aviso en el
// panel + Telegram si lo vinculó) y a Alberto (Telegram + correo). Nunca
// corta el servicio: el exceso (0,15 €/conversación) se factura a mano.
//
// El tope DIARIO de IA (lib/bot/spend.ts) sigue igual como freno de coste.
import "server-only";
import { isDemoSlug, RECEPZIA_HUB_SLUG } from "./demo";
import { prisma } from "./db";
import { logAudit } from "./audit";
import { planOf, quotaLevel, monthKey, overageFor, staffWarning, isPlanId, eurCents, OVERAGE_CENTS } from "./plans";

const WINDOW_MS = 24 * 3600_000;

export interface QuotaNotifier {
  admin: (subject: string, text: string) => Promise<void>;
  tenant: (tenantId: string, text: string) => Promise<void>;
}

const defaultNotifier: QuotaNotifier = {
  async admin(subject, text) {
    const { notifyAdmin } = await import("./telegram");
    await notifyAdmin(`📊 ${text}`).catch(() => {});
    const { sendMail } = await import("./email");
    const { ALERT_TO } = await import("./health");
    await sendMail({
      to: ALERT_TO,
      subject: `📊 Recepzia — ${subject}`,
      html: `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p><p style="color:#6B7A88;font-size:13px">Aviso automático de Recepzia. Uno por negocio, mes y nivel (80 % y 100 %).</p>`,
      text,
    }).catch(() => {});
  },
  async tenant(tenantId, text) {
    const { notifyTenant } = await import("./telegram");
    await notifyTenant(tenantId, text);
  },
};

export function ownerQuotaText(level: 80 | 100, used: number, quota: number, planLabel: string): string {
  return level === 100
    ? `Has llegado a las ${quota} conversaciones de tu plan ${planLabel} este mes. Tu asistente sigue atendiendo igual; cada conversación de más cuesta ${eurCents(OVERAGE_CENTS)} + IVA y se suma a tu factura.`
    : `Llevas ${used} de ${quota} conversaciones de este mes (80 %) en tu plan ${planLabel}. No se corta nada: si te pasas, cada conversación de más cuesta ${eurCents(OVERAGE_CENTS)} + IVA.`;
}

/**
 * Cuenta la conversación si abre una ventana nueva de 24 h. Devuelve si contó.
 * Atómico: dos mensajes simultáneos del mismo cliente cuentan una sola vez.
 * Nunca lanza hacia el bot (lo llama tryAgentTurn con .catch).
 */
export async function countConversation(
  tenantId: string,
  convId: string,
  opts: { now?: Date; notify?: QuotaNotifier } = {}
): Promise<{ counted: boolean; month?: string; conversations?: number }> {
  const now = opts.now ?? new Date();
  const claimed = await prisma.waConversation.updateMany({
    where: { id: convId, tenantId, OR: [{ aiWindowAt: null }, { aiWindowAt: { lte: new Date(now.getTime() - WINDOW_MS) } }] },
    data: { aiWindowAt: now },
  });
  if (claimed.count !== 1) return { counted: false };

  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true, slug: true, plan: true, status: true, timezone: true } });
  if (!t) return { counted: false };
  const month = monthKey(now, t.timezone);
  const inTrial = t.status === "trial";
  const row = await prisma.botMonthlyUsage.upsert({
    where: { tenantId_month: { tenantId, month } },
    create: { tenantId, month, conversations: 1, trialConversations: inTrial ? 1 : 0 },
    update: { conversations: { increment: 1 }, ...(inTrial ? { trialConversations: { increment: 1 } } : {}) },
  });

  await maybeAlert(t, tenantId, row, opts.notify ?? defaultNotifier, now).catch((e) => console.error(`cupo: fallo avisando (tenant ${tenantId})`, e));
  return { counted: true, month, conversations: row.conversations };
}

async function maybeAlert(
  t: { name: string; slug: string; plan: string },
  tenantId: string,
  row: { id: string; month: string; conversations: number },
  notify: QuotaNotifier,
  now: Date
): Promise<void> {
  const plan = planOf(t.plan);
  const level = quotaLevel(row.conversations, plan.conversations);
  if (level === 0) return;
  // Reclama el aviso ANTES de enviarlo: una sola vez por mes y nivel.
  const field = level === 100 ? "alert100At" : "alert80At";
  const claimed = await prisma.botMonthlyUsage.updateMany({ where: { id: row.id, [field]: null }, data: { [field]: now } });
  if (claimed.count !== 1) return;
  // Al llegar al 100 % ya no tiene sentido mandar después el del 80 %.
  if (level === 100) await prisma.botMonthlyUsage.updateMany({ where: { id: row.id, alert80At: null }, data: { alert80At: now } });

  const used = row.conversations;
  const pct = Math.round((used * 100) / Math.max(1, plan.conversations));
  await notify.tenant(tenantId, ownerQuotaText(level, used, plan.conversations, plan.label)).catch(() => {});
  await notify
    .admin(
      level === 100 ? `${t.name} ha llegado a su cupo` : `${t.name} va por el 80 % de su cupo`,
      `${t.name} (${t.slug}) lleva ${used} de ${plan.conversations} conversaciones en ${row.month} (${pct} %, plan ${plan.label}).` +
        (level === 100 ? ` A partir de aquí cada conversación suma ${eurCents(OVERAGE_CENTS)} al informe de exceso.` : "")
    )
    .catch(() => {});
  await logAudit({ tenantId, actor: "sistema", action: `quota.${level}`, entity: "tenant", entityId: tenantId, summary: `Cupo al ${level} %: ${used}/${plan.conversations} conversaciones (${row.month})` }).catch(() => {});
}

export interface QuotaStatus {
  month: string;
  planLabel: string;
  quota: number;
  used: number;
  level: 0 | 80 | 100;
}

/** Consumo del mes en curso (panel del dueño y ficha del admin). */
export async function quotaStatus(t: { id: string; plan: string; timezone: string }, now = new Date()): Promise<QuotaStatus> {
  const month = monthKey(now, t.timezone);
  const plan = planOf(t.plan);
  const row = await prisma.botMonthlyUsage.findUnique({ where: { tenantId_month: { tenantId: t.id, month } }, select: { conversations: true } }).catch(() => null);
  const used = row?.conversations ?? 0;
  return { month, planLabel: plan.label, quota: plan.conversations, used, level: quotaLevel(used, plan.conversations) };
}

/** Aviso del panel del dueño: solo al 80 % o más. */
export function quotaBanner(s: QuotaStatus): { tone: "info" | "warn"; text: string } | null {
  if (s.level === 0) return null;
  return { tone: s.level === 100 ? "warn" : "info", text: ownerQuotaText(s.level, s.used, s.quota, s.planLabel) };
}

// ---------- Informe mensual de exceso (para facturar a mano) ----------

export interface OverageRow {
  tenantId: string;
  name: string;
  slug: string;
  status: string;
  plan: string; // etiqueta
  planIsLegacy: boolean;
  founder: boolean;
  priceCents: number;
  quota: number;
  conversations: number;
  trialConversations: number;
  billable: number;
  extra: number;
  extraCents: number;
  /** Alta pendiente de facturar (Salud y Dental, mientras no se marque como facturada). */
  setupPendingCents: number;
  staffCount: number;
  staffWarning: string | null;
}

export interface OverageReport {
  month: string;
  rows: OverageRow[];
  totalExtraCents: number;
  totalSetupPendingCents: number;
}

export async function overageReport(month: string): Promise<OverageReport> {
  const [tenants, usage, staff] = await Promise.all([
    prisma.tenant.findMany({
      select: { id: true, name: true, slug: true, status: true, plan: true, founder: true, mrrCents: true, setupFeeBilled: true },
      orderBy: { name: "asc" },
    }),
    prisma.botMonthlyUsage.findMany({ where: { month } }),
    prisma.barber.groupBy({ by: ["tenantId"], where: { active: true }, _count: { _all: true } }),
  ]);
  const byTenant = new Map(usage.map((u) => [u.tenantId, u]));
  const staffBy = new Map(staff.map((s) => [s.tenantId, s._count._all]));
  const rows: OverageRow[] = [];
  for (const t of tenants) {
    const u = byTenant.get(t.id);
    if (!u && t.status === "churned") continue; // de baja y sin uso: fuera del informe
    if (isDemoSlug(t.slug) || t.slug === RECEPZIA_HUB_SLUG) continue; // demo por sector y su hub (Recepzia): no se facturan
    const plan = planOf(t.plan);
    const conversations = u?.conversations ?? 0;
    const trialConversations = u?.trialConversations ?? 0;
    const billable = Math.max(0, conversations - trialConversations);
    const { extra, cents } = overageFor(billable, plan.conversations);
    const staffCount = staffBy.get(t.id) ?? 0;
    rows.push({
      tenantId: t.id,
      name: t.name,
      slug: t.slug,
      status: t.status,
      plan: plan.label,
      planIsLegacy: !isPlanId(t.plan),
      founder: t.founder,
      priceCents: t.mrrCents,
      quota: plan.conversations,
      conversations,
      trialConversations,
      billable,
      extra,
      extraCents: cents,
      setupPendingCents: !t.setupFeeBilled && t.status !== "churned" ? plan.setupCents : 0,
      staffCount,
      staffWarning: staffWarning(t.plan, staffCount),
    });
  }
  rows.sort((a, b) => b.extraCents - a.extraCents || b.setupPendingCents - a.setupPendingCents || a.name.localeCompare(b.name, "es"));
  return {
    month,
    rows,
    totalExtraCents: rows.reduce((s, r) => s + r.extraCents, 0),
    totalSetupPendingCents: rows.reduce((s, r) => s + r.setupPendingCents, 0),
  };
}

const STATUS_LABEL: Record<string, string> = { active: "Activa", trial: "Prueba", paused: "Pausada", churned: "Baja" };

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "boolean" ? (v ? "Sí" : "No") : String(v);
  // Anti-inyección de fórmulas al abrir el CSV en Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

const euros = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** CSV para Excel (BOM, coma decimal española en los importes). */
export function overageCsv(r: OverageReport): string {
  const header = ["Mes", "Negocio", "Identificador", "Estado", "Plan", "Fundador", "Cuota (€/mes sin IVA)", "Cupo", "Conversaciones", "En prueba", "Facturables", "Exceso", "Importe exceso (€ sin IVA)", "Alta pendiente (€ sin IVA)", "Profesionales", "Aviso"];
  const lines = r.rows.map((x) =>
    [r.month, x.name, x.slug, STATUS_LABEL[x.status] ?? x.status, x.plan + (x.planIsLegacy ? " (plan antiguo)" : ""), x.founder, euros(x.priceCents), x.quota, x.conversations, x.trialConversations, x.billable, x.extra, euros(x.extraCents), euros(x.setupPendingCents), x.staffCount, x.staffWarning ?? ""]
      .map(csvCell)
      .join(",")
  );
  return "﻿" + [header.join(","), ...lines].join("\r\n");
}
