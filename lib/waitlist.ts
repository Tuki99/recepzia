import "server-only";
import { tenantDb } from "./tenant-db";
import { sendWa } from "./wa/send";
import { logAudit } from "./audit";
import { fmtTime, fmtDateShort, WEEKDAYS } from "./constants";

/** Recuperación automática de huecos (por afinidad de barbero) dentro del tenant. */
export async function recoverGapForBooking(tenantId: string, bookingId: string) {
  const db = tenantDb(tenantId);
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { barber: true, service: true } });
  if (!booking) return null;

  const candidates = await db.waitlist.findMany({
    where: {
      status: "waiting",
      desiredFrom: { lte: booking.startAt },
      desiredTo: { gte: booking.startAt },
      OR: [{ barberId: booking.barberId }, { barberId: null }, { flexible: true }],
    },
    include: { client: true, service: true, barber: true },
  });
  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const affA = a.barberId === booking.barberId ? 1 : 0;
    const affB = b.barberId === booking.barberId ? 1 : 0;
    if (affA !== affB) return affB - affA;
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });

  const best = candidates[0];
  const when = `${WEEKDAYS[booking.startAt.getDay()]} ${fmtDateShort(booking.startAt)} a las ${fmtTime(booking.startAt)}`;

  await db.waitlist.updateMany({ where: { id: best.id }, data: { status: "offered", offeredAt: new Date(), offeredBookingSlot: booking.startAt } });

  const msg =
    `¡Hola ${best.client.name.split(" ")[0]}! 💈 Se acaba de liberar un hueco para ` +
    `*${booking.service.name}* con *${booking.barber.name.split(" ")[0]}* el ${when}. ` +
    `¿Lo quieres? Responde *SÍ* y es tuyo.`;
  await sendWa(tenantId, best.client.phone, msg, { kind: "system", clientId: best.clientId, meta: { waitlistId: best.id, offeredSlot: booking.startAt.toISOString() } });

  await logAudit({
    tenantId, actor: "Ruby", action: "gap.recovered", entity: "waitlist", entityId: best.id,
    summary: `Hueco de ${fmtTime(booking.startAt)} ofrecido a ${best.client.name} (afinidad con ${booking.barber.name.split(" ")[0]})`,
  });

  return { waitlistId: best.id, client: best.client, barber: booking.barber, service: booking.service, slot: booking.startAt, affinity: best.barberId === booking.barberId };
}

export async function acceptWaitlistOffer(tenantId: string, waitlistId: string) {
  const db = tenantDb(tenantId);
  const wl = await db.waitlist.findFirst({ where: { id: waitlistId }, include: { client: true, service: true, barber: true } });
  if (!wl || wl.status !== "offered" || !wl.offeredBookingSlot || !wl.barberId) return null;

  const start = wl.offeredBookingSlot;
  const end = new Date(start.getTime() + wl.service.durationMin * 60000);

  const booking = await db.booking.create({
    data: {
      tenantId, clientId: wl.clientId, barberId: wl.barberId, serviceId: wl.serviceId, startAt: start, endAt: end,
      status: "confirmed", priceCents: wl.service.priceCents, source: "whatsapp", fromWaitlist: true, confirmedAt: new Date(),
    },
  });
  await db.waitlist.updateMany({ where: { id: wl.id }, data: { status: "filled" } });
  await sendWa(tenantId, wl.client.phone, `¡Hecho! ✅ Te esperamos el ${fmtDateShort(start)} a las ${fmtTime(start)}. ¡Hasta luego! 💈`, { clientId: wl.clientId });
  await logAudit({ tenantId, actor: "Ruby", action: "gap.filled", entity: "booking", entityId: booking.id, summary: `Hueco recuperado y confirmado · ${wl.client.name} · ${fmtTime(start)}` });
  return booking;
}
