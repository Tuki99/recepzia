// Ruby — fechas de calendario en la zona horaria del TENANT (no la del
// contenedor, que corre en UTC). Mismo patrón TZDate que lib/booking/slots.ts.
// Trabajamos con "ymd" (string "YYYY-MM-DD") como moneda de cambio: es estable,
// serializable en la URL y no arrastra horas.
import { TZDate } from "@date-fns/tz";

/** Fecha de calendario de un instante, vista desde la TZ dada. */
export function ymdInTz(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Valida un "YYYY-MM-DD" de searchParams. Devuelve null si no es una fecha real. */
export function parseYmd(s: string | undefined | null): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
  return s;
}

/** [medianoche, medianoche+1d) del día del TENANT, como instantes UTC. */
export function dayBoundsTz(ymd: string, tz: string): { start: Date; end: Date } {
  const [y, m, d] = ymd.split("-").map(Number);
  const start = new Date(new TZDate(y, m - 1, d, 0, 0, 0, tz).getTime());
  const end = new Date(new TZDate(y, m - 1, d + 1, 0, 0, 0, tz).getTime());
  return { start, end };
}

/** Suma días de calendario a un ymd (aritmética UTC pura: sin sorpresas de DST). */
export function addDaysYmd(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Lunes de la semana a la que pertenece el ymd. */
export function mondayOfYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=domingo
  return addDaysYmd(ymd, dow === 0 ? -6 : 1 - dow);
}

/** Rejilla mensual completa (semanas L-D que cubren el mes del ymd). */
export function monthGridYmd(ymd: string): { first: string; gridStart: string; gridEnd: string } {
  const [y, m] = ymd.split("-").map(Number);
  const first = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const gridStart = mondayOfYmd(first);
  const gridEnd = addDaysYmd(mondayOfYmd(last), 6); // domingo de la última semana
  return { first, gridStart, gridEnd };
}

/** Hora fraccional local del tenant (para posicionar eventos en el timeline). */
export function hourInTz(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const min = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return (h === 24 ? 0 : h) + min / 60;
}
