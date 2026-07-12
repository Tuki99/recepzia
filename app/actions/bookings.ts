"use server";

import { revalidatePath } from "next/cache";
import { getTenantContextStrict } from "@/lib/ctx";
import { logAudit } from "@/lib/audit";
import { recoverGapForBooking } from "@/lib/waitlist";
import { availableSlots } from "@/lib/booking/slots";
import { createBookingSafe } from "@/lib/booking/create";
import { normalizePhone } from "@/lib/phone";
import { fmtDateShort, fmtTime } from "@/lib/constants";

export async function setBookingStatus(bookingId: string, status: string) {
  const { db, tenantId, session } = await getTenantContextStrict();
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true } });
  if (!booking) return { ok: false };

  await db.booking.updateMany({
    where: { id: bookingId },
    data: { status, confirmedAt: status === "confirmed" ? new Date() : undefined, cancelledAt: status === "cancelled" ? new Date() : undefined },
  });

  if (status === "completed") {
    await db.client.updateMany({ where: { id: booking.clientId }, data: { visits: { increment: 1 }, totalSpentCents: { increment: booking.priceCents }, points: { increment: Math.round(booking.priceCents / 100) }, lastVisitAt: new Date() } });
  }
  if (status === "no_show") {
    await db.client.updateMany({ where: { id: booking.clientId }, data: { noShows: { increment: 1 } } });
  }

  await logAudit({ tenantId, actor: session.email, action: `booking.${status}`, entity: "booking", entityId: bookingId, summary: `${booking.client.name} · ${fmtDateShort(booking.startAt)} ${fmtTime(booking.startAt)}` });

  // Toda cancelación recupera el hueco (antes solo cancelAndRecover lo hacía;
  // cancelar desde aquí dejaba la lista de espera sin avisar de nada).
  if (status === "cancelled") await recoverGapForBooking(tenantId, bookingId).catch(() => null);

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  return { ok: true };
}

export async function cancelAndRecover(bookingId: string) {
  const { db, tenantId, session } = await getTenantContextStrict();
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true, barber: true, service: true } });
  if (!booking) return { ok: false };

  await db.booking.updateMany({ where: { id: bookingId }, data: { status: "cancelled", cancelledAt: new Date() } });
  await logAudit({ tenantId, actor: session.email, action: "booking.cancelled", entity: "booking", entityId: bookingId, summary: `Cancelada · ${booking.client.name} · ${fmtTime(booking.startAt)}` });

  const recovery = await recoverGapForBooking(tenantId, bookingId);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/whatsapp");
  return {
    ok: true,
    recovered: recovery ? { clientName: recovery.client.name, barberName: recovery.barberName, time: fmtTime(recovery.slot), affinity: recovery.affinity } : null,
  };
}

export async function createBooking(input: {
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  barberId: string;
  serviceId: string;
  startIso: string;
  source?: string;
}) {
  const { db, tenantId, session } = await getTenantContextStrict();
  const service = await db.service.findFirst({ where: { id: input.serviceId } });
  if (!service) return { ok: false, error: "Servicio no encontrado" };

  let clientId = input.clientId;
  if (!clientId) {
    if (!input.clientName || !input.clientPhone) return { ok: false, error: "Faltan datos del cliente" };
    const phone = normalizePhone(input.clientPhone);
    const existing = await db.client.findFirst({ where: { phone } });
    clientId = existing ? existing.id : (await db.client.create({ data: { tenantId, name: input.clientName, phone } })).id;
  }

  const start = new Date(input.startIso);
  const res = await createBookingSafe(db, { tenantId, clientId, barberId: input.barberId, serviceId: input.serviceId, startAt: start, durationMin: service.durationMin, priceCents: service.priceCents, source: input.source || "dashboard" });
  if (!res.ok) return { ok: false, error: "Ese hueco ya está ocupado. Elige otra hora." };
  const booking = res.booking;
  await logAudit({ tenantId, actor: session.email, action: "booking.created", entity: "booking", entityId: booking.id, summary: `${booking.client.name} · ${service.name} con ${booking.barber.name.split(" ")[0]} · ${fmtTime(start)}` });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  return { ok: true, bookingId: booking.id };
}

export async function getSlots(barberId: string, serviceId: string, dateIso: string) {
  const { db, tenantId, tenant } = await getTenantContextStrict();
  const service = await db.service.findFirst({ where: { id: serviceId } });
  if (!service) return [];
  const slots = await availableSlots(tenantId, barberId, service.durationMin, new Date(dateIso), tenant.slotStepMin);
  return slots.map((s) => ({ iso: s.start.toISOString(), label: s.label }));
}
