import "server-only";
import { TZDate } from "@date-fns/tz";
import { prisma } from "../db";
import { tenantDb } from "../tenant-db";

export interface Slot {
  start: Date; // instante UTC exacto del comienzo del hueco
  label: string; // "HH:mm" en la zona horaria del tenant
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Huecos libres de un barbero (de ESTE tenant) para un servicio en un día.
 *
 * Toda hora de pared (schedule.startMin/endMin, medianoche del día) se
 * interpreta en la zona horaria del tenant (tenant.timezone) vía TZDate, así que
 * `slot.start` es el instante UTC correcto INDEPENDIENTEMENTE de la TZ del
 * proceso/contenedor. Esto arregla el bug de horarios desfasados 1-2 h cuando el
 * contenedor corría en UTC. La ocupación se compara por instantes absolutos.
 *
 * `nowOverride` existe para tests deterministas del corte "hueco ya pasado".
 */
export async function availableSlots(
  tenantId: string,
  barberId: string,
  serviceDurationMin: number,
  day: Date,
  stepMin = 15,
  nowOverride?: Date
): Promise<Slot[]> {
  const db = tenantDb(tenantId);
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { timezone: true } });
  const tz = tenant?.timezone || "Europe/Madrid";

  // Día de calendario EN la zona del tenant.
  const zDay = new TZDate(day.getTime(), tz);
  const y = zDay.getFullYear();
  const mo = zDay.getMonth();
  const d = zDay.getDate();
  const weekday = zDay.getDay();

  // Límites del día como instantes UTC (medianoche local del tenant).
  const dayStart = new Date(new TZDate(y, mo, d, 0, 0, 0, tz).getTime());
  const dayEnd = new Date(new TZDate(y, mo, d + 1, 0, 0, 0, tz).getTime());

  const [schedules, exceptions, bookings] = await Promise.all([
    db.schedule.findMany({ where: { barberId, weekday } }),
    db.scheduleException.findMany({ where: { date: { gte: dayStart, lt: dayEnd }, OR: [{ barberId }, { barberId: null }] } }),
    db.booking.findMany({
      where: { barberId, startAt: { gte: dayStart, lt: dayEnd }, status: { in: ["pending", "confirmed", "completed"] } },
      select: { startAt: true, endAt: true },
    }),
  ]);

  if (!schedules.length) return [];
  if (exceptions.some((e) => e.type === "off" && e.startMin == null)) return [];

  // Ocupación por INSTANTES absolutos (no minutos de pared, que dependían de la TZ del proceso).
  const busy = bookings.map((b) => ({ start: b.startAt.getTime(), end: b.endAt.getTime() }));
  const leadMin = await prisma.tenant
    .findUnique({ where: { id: tenantId }, select: { bookingMinLeadMin: true } })
    .then((t) => Math.max(0, t?.bookingMinLeadMin || 0))
    .catch(() => 0);
  const nowMs = (nowOverride ?? new Date()).getTime() + leadMin * 60000;

  const slots: Slot[] = [];
  for (const sch of schedules) {
    for (let m = sch.startMin; m + serviceDurationMin <= sch.endMin; m += stepMin) {
      const slotEndMin = m + serviceDurationMin;
      // Excepciones parciales: comparación en minutos de pared (DST-safe: no cruzan medianoche).
      if (exceptions.some((e) => e.startMin != null && e.endMin != null && m < e.endMin && slotEndMin > e.startMin)) continue;
      const hh = Math.floor(m / 60);
      const mm = m % 60;
      const startMs = new TZDate(y, mo, d, hh, mm, 0, tz).getTime();
      const endMs = startMs + serviceDurationMin * 60000;
      if (busy.some((b) => startMs < b.end && endMs > b.start)) continue;
      if (startMs <= nowMs) continue; // hueco ya pasado
      slots.push({ start: new Date(startMs), label: `${pad(hh)}:${pad(mm)}` });
    }
  }
  return slots;
}

export async function nextSlots(
  tenantId: string,
  barberId: string,
  serviceDurationMin: number,
  count = 6,
  stepMin = 15,
  maxDaysAhead = 14
): Promise<Slot[]> {
  const out: Slot[] = [];
  const day = new Date();
  for (let i = 0; i < maxDaysAhead && out.length < count; i++) {
    const d = new Date(day);
    d.setDate(d.getDate() + i);
    out.push(...(await availableSlots(tenantId, barberId, serviceDurationMin, d, stepMin)));
  }
  return out.slice(0, count);
}
