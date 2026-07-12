import "server-only";
import { tenantDb } from "../tenant-db";

export interface Slot {
  start: Date;
  label: string;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function minutesOf(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** Huecos libres de un barbero (de ESTE tenant) para un servicio en un día. */
export async function availableSlots(
  tenantId: string,
  barberId: string,
  serviceDurationMin: number,
  day: Date,
  stepMin = 15
): Promise<Slot[]> {
  const db = tenantDb(tenantId);
  const weekday = day.getDay();
  const dayStart = startOfDay(day);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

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

  const busy = bookings.map((b) => ({ start: minutesOf(b.startAt), end: minutesOf(b.endAt) }));
  const now = new Date();
  const isToday = startOfDay(now).getTime() === dayStart.getTime();
  const nowMin = minutesOf(now);

  const slots: Slot[] = [];
  for (const sch of schedules) {
    for (let m = sch.startMin; m + serviceDurationMin <= sch.endMin; m += stepMin) {
      const slotEnd = m + serviceDurationMin;
      if (busy.some((b) => m < b.end && slotEnd > b.start)) continue;
      if (exceptions.some((e) => e.startMin != null && e.endMin != null && m < e.endMin && slotEnd > e.startMin)) continue;
      if (isToday && m <= nowMin) continue;
      const h = Math.floor(m / 60);
      const min = m % 60;
      slots.push({ start: new Date(dayStart.getTime() + m * 60000), label: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` });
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
