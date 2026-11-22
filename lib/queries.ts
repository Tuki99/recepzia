import "server-only";
import type { TenantDb } from "./tenant-db";
import type { Prisma } from "@prisma/client";

export function dayBounds(offset = 0): { start: Date; end: Date } {
  const start = new Date();
  start.setDate(start.getDate() + offset);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

/** Conteos de citas por día en los últimos N días (para sparklines), aislado por tenant. */
export async function recentBookingCounts(
  db: TenantDb,
  days = 7,
  scope: Prisma.BookingWhereInput = {}
): Promise<number[]> {
  const { start } = dayBounds(-(days - 1));
  const bookings = await db.booking.findMany({
    where: { startAt: { gte: start }, status: { not: "cancelled" }, ...scope },
    select: { startAt: true },
  });
  const buckets = new Array(days).fill(0);
  const base = start.getTime();
  for (const b of bookings) {
    const idx = Math.floor((b.startAt.getTime() - base) / 86400000);
    if (idx >= 0 && idx < days) buckets[idx]++;
  }
  return buckets;
}
