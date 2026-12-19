// Planes de Recepzia (decisión de Alberto, 18-dic-2026). Funciones puras: se
// usan en el servidor y en el panel. Los importes salen de la web
// (rama web-astro, web/src/data/sitio.ts: PLANES y CONDICIONES); si cambian
// allí, hay que cambiarlos aquí también.
//
// Cobro: factura manual de Soluciones Internet S.L. La app solo cuenta y
// avisa; nunca corta el servicio por pasarse del cupo.

export type PlanId = "solo" | "equipo" | "salud" | "dental";

export interface PlanDef {
  id: PlanId;
  label: string;
  /** Cuota mensual sin IVA, en céntimos. */
  priceCents: number;
  /** Alta (pago único) sin IVA, en céntimos. */
  setupCents: number;
  /** Profesionales incluidos (solo se avisa, no se bloquea). */
  staffMax: number;
  /** Conversaciones IA incluidas al mes. */
  conversations: number;
}

export const PLANS: Record<PlanId, PlanDef> = {
  solo: { id: "solo", label: "Solo", priceCents: 3900, setupCents: 0, staffMax: 2, conversations: 150 },
  equipo: { id: "equipo", label: "Equipo", priceCents: 6900, setupCents: 0, staffMax: 6, conversations: 500 },
  salud: { id: "salud", label: "Salud", priceCents: 8900, setupCents: 14900, staffMax: 6, conversations: 800 },
  dental: { id: "dental", label: "Dental", priceCents: 11900, setupCents: 14900, staffMax: 6, conversations: 800 },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

/** Fundadores: 10 plazas, plan Equipo a 49 €/mes de por vida. */
export const FOUNDER = { plan: "equipo" as PlanId, priceCents: 4900, seats: 10 };

/** Exceso: 0,15 € (sin IVA) por conversación por encima del cupo. */
export const OVERAGE_CENTS = 15;

/** Planes antiguos (antes de dic-2026): se tratan como Equipo. */
export const DEFAULT_PLAN: PlanId = "equipo";

export function isPlanId(p: unknown): p is PlanId {
  return typeof p === "string" && p in PLANS;
}

/** Definición del plan; un valor desconocido o antiguo (ruby, ruby_pro) = Equipo. */
export function planOf(plan: string | null | undefined): PlanDef {
  return isPlanId(plan) ? PLANS[plan] : PLANS[DEFAULT_PLAN];
}

/** Plan por defecto al dar de alta, según el sector (lib/vertical.ts). */
export function defaultPlanForVertical(vertical: string | null | undefined): PlanId {
  switch (vertical) {
    case "dental":
      return "dental";
    case "fisio":
    case "podologia":
    case "clinica":
      return "salud";
    default:
      return "equipo"; // veterinaria incluida (decisión 18-dic-2026)
  }
}

/** Cuota mensual: la del plan, o la de fundador. */
export function priceCentsFor(plan: string, founder = false): number {
  return founder ? FOUNDER.priceCents : planOf(plan).priceCents;
}

/** 0 = normal, 80 = aviso, 100 = cupo alcanzado. */
export function quotaLevel(used: number, quota: number): 0 | 80 | 100 {
  if (quota <= 0) return used > 0 ? 100 : 0;
  if (used >= quota) return 100;
  if (used * 100 >= quota * 80) return 80;
  return 0;
}

/** Conversaciones por encima del cupo y su importe en céntimos (sin IVA). */
export function overageFor(billable: number, quota: number): { extra: number; cents: number } {
  const extra = Math.max(0, billable - quota);
  return { extra, cents: extra * OVERAGE_CENTS };
}

/** Aviso si el negocio tiene más profesionales de los que incluye su plan. */
export function staffWarning(plan: string, staffCount: number): string | null {
  const p = planOf(plan);
  if (staffCount <= p.staffMax) return null;
  return `Tiene ${staffCount} profesionales y el plan ${p.label} incluye ${p.staffMax}.`;
}

/** "YYYY-MM" del instante dado, en la zona horaria del negocio. */
export function monthKey(d: Date, tz = "Europe/Madrid"): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

export function isMonthKey(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

/** Mes anterior o siguiente de un "YYYY-MM". */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** "diciembre de 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
}

export function eurCents(cents: number): string {
  return (cents / 100).toLocaleString("es-ES", { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }) + " €";
}
