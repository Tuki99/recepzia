"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getTenantContextStrict } from "@/lib/ctx";
import { logAudit } from "@/lib/audit";
import { accrueVisit, revertVisit } from "@/lib/loyalty";
import { recoverGapForBooking, settleWaitlistForBooking } from "@/lib/waitlist";
import { availableSlots } from "@/lib/booking/slots";
import { createBookingSafe } from "@/lib/booking/create";
import { normalizePhone } from "@/lib/phone";
import { fmtDateShort, fmtTime, type Role } from "@/lib/constants";
import { tenantPerms, type TenantPermFlags } from "@/lib/rbac";
import { dashboardBookingSchema, firstError } from "@/lib/validation";

/** Un barbero solo actúa sobre SUS citas, salvo que el dueño le abra todas. */
function ownsBooking(
  session: { role: string; barberId?: string | null },
  tenant: TenantPermFlags,
  bookingBarberId: string
): boolean {
  if (session.role !== "barber") return true;
  if (tenantPerms(tenant, session.role as Role).seesAllCalendars) return true;
  return !!session.barberId && session.barberId === bookingBarberId;
}

const BOOKING_STATUSES = ["pending", "confirmed", "completed", "no_show", "cancelled"];

export async function setBookingStatus(bookingId: string, status: string) {
  if (!BOOKING_STATUSES.includes(status)) return { ok: false, error: "Estado no válido" };
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true } });
  if (!booking) return { ok: false };
  if (!ownsBooking(session, tenant, booking.barberId)) return { ok: false, error: "Solo puedes gestionar tus propias citas" };

  // CAS: solo transiciona si el estado REALMENTE cambia — un doble clic o una
  // repetición de la action no debe acumular visitas/no-shows dos veces.
  const changed = await db.booking.updateMany({
    where: { id: bookingId, status: { not: status } },
    data: { status, confirmedAt: status === "confirmed" ? new Date() : undefined, cancelledAt: status === "cancelled" ? new Date() : undefined },
  });
  if (changed.count !== 1) return { ok: true };

  // Deshacer lo que sumó el estado ANTERIOR: el cron da por completadas las
  // citas pasadas, y el barbero puede corregir después a "no vino" (o al revés).
  if (booking.status === "completed" && status !== "completed") {
    await revertVisit(db, booking.clientId, booking.priceCents);
  }
  if (booking.status === "no_show" && status !== "no_show") {
    await db.client.updateMany({ where: { id: booking.clientId, noShows: { gt: 0 } }, data: { noShows: { decrement: 1 } } });
  }

  if (status === "completed") {
    // Acumula visita/gasto/puntos → también avanza los sellos de fidelidad
    await accrueVisit(db, booking.clientId, booking.priceCents);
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
  revalidatePath("/dashboard/calendar");
  revalidatePath(`/dashboard/clients/${booking.clientId}`);
  return { ok: true };
}

export async function cancelAndRecover(bookingId: string) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true, barber: true, service: true } });
  if (!booking) return { ok: false };
  if (!ownsBooking(session, tenant, booking.barberId)) return { ok: false, error: "Solo puedes gestionar tus propias citas" };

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

export async function createBooking(input: unknown) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  const perms = tenantPerms(tenant, session.role as Role);
  if (session.role === "barber" && !perms.canCreateBookings) {
    return { ok: false, error: "Tu perfil no puede crear citas — pídeselo al dueño" };
  }

  const parsed = dashboardBookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data;
  let barberId = data.barberId;
  if (session.role === "barber") {
    // Sin permiso de agenda global, la cita se asigna siempre a sí mismo.
    if (!perms.seesAllCalendars) {
      if (!session.barberId) return { ok: false, error: "Tu usuario no está vinculado a un profesional" };
      barberId = session.barberId;
    }
  }

  const [service, barber, offersService] = await Promise.all([
    db.service.findFirst({ where: { id: data.serviceId, active: true } }),
    db.barber.findFirst({ where: { id: barberId, active: true }, select: { id: true } }),
    db.barberService.findFirst({
      where: { barberId, serviceId: data.serviceId },
      select: { barberId: true },
    }),
  ]);
  if (!service) return { ok: false, error: "Servicio no disponible" };
  if (!barber || !offersService) {
    return { ok: false, error: "Profesional no disponible para ese servicio" };
  }

  const start = new Date(data.startIso);
  const validSlots = await availableSlots(
    tenantId,
    barberId,
    service.durationMin,
    start,
    tenant.slotStepMin
  );
  if (!validSlots.some((slot) => slot.start.getTime() === start.getTime())) {
    return { ok: false, error: "Ese hueco ya no está disponible. Busca de nuevo." };
  }

  let clientId = data.clientId;
  if (clientId) {
    const existing = await db.client.findFirst({
      where: { id: clientId },
      select: { id: true },
    });
    if (!existing) return { ok: false, error: "Cliente no encontrado" };
    clientId = existing.id;
  } else {
    const phone = normalizePhone(data.clientPhone!);
    if (perms.seesPhones) {
      const existing = await db.client.findFirst({ where: { phone } });
      clientId = existing
        ? existing.id
        : (
            await db.client.create({
              data: { tenantId, name: data.clientName!, phone },
            })
          ).id;
    } else {
      // Sin permiso de teléfonos no se resuelve teléfono → identidad. Sólo se
      // permite crear una ficha realmente nueva; un duplicado da error neutro.
      try {
        clientId = (
          await db.client.create({
            data: { tenantId, name: data.clientName!, phone },
          })
        ).id;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          return {
            ok: false,
            error:
              "No se pudo crear la reserva con esos datos. Abre la ficha desde Clientes y pulsa «Nueva reserva».",
          };
        }
        throw error;
      }
    }
  }

  const res = await createBookingSafe(db, { tenantId, clientId, barberId, serviceId: data.serviceId, startAt: start, durationMin: service.durationMin, priceCents: service.priceCents, source: "dashboard", notes: data.note || "" });
  if (!res.ok) {
    return {
      ok: false,
      error:
        res.reason === "invalid-relation"
          ? "Cliente, servicio o profesional no válido"
          : "Ese hueco ya está ocupado. Elige otra hora.",
    };
  }
  const booking = res.booking;
  // Si estaba en lista de espera de este servicio, su espera queda satisfecha
  await settleWaitlistForBooking(db, clientId, data.serviceId).catch(() => null);
  await logAudit({ tenantId, actor: session.email, action: "booking.created", entity: "booking", entityId: booking.id, summary: `${booking.client.name} · ${service.name} con ${booking.barber.name.split(" ")[0]} · ${fmtTime(start)}` });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/waitlist");
  return { ok: true, bookingId: booking.id };
}

export async function getSlots(barberId: string, serviceId: string, dateIso: string) {
  const { db, tenantId, tenant, session } = await getTenantContextStrict();
  const perms = tenantPerms(tenant, session.role as Role);
  if (
    session.role === "barber" &&
    (!perms.canCreateBookings ||
      (!perms.seesAllCalendars && session.barberId !== barberId))
  ) {
    return [];
  }
  const [service, barber, offersService] = await Promise.all([
    db.service.findFirst({ where: { id: serviceId, active: true } }),
    db.barber.findFirst({ where: { id: barberId, active: true }, select: { id: true } }),
    db.barberService.findFirst({
      where: { barberId, serviceId },
      select: { barberId: true },
    }),
  ]);
  if (!service || !barber || !offersService) return [];
  const slots = await availableSlots(tenantId, barberId, service.durationMin, new Date(dateIso), tenant.slotStepMin);
  return slots.map((s) => ({ iso: s.start.toISOString(), label: s.label }));
}

/** Duplica una cita a la semana siguiente, mismo hueco (lista-25 #6). */
export async function duplicateBooking(bookingId: string) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  const src = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true, service: true, barber: true } });
  if (!src) return { ok: false, error: "Cita no encontrada" };
  if (!ownsBooking(session, tenant, src.barberId)) return { ok: false, error: "Solo puedes duplicar tus propias citas" };
  const start = new Date(src.startAt.getTime() + 7 * 24 * 3600_000);
  const durationMin = Math.round((src.endAt.getTime() - src.startAt.getTime()) / 60000);
  const res = await createBookingSafe(db, {
    tenantId, clientId: src.clientId, barberId: src.barberId, serviceId: src.serviceId,
    startAt: start, durationMin, priceCents: src.priceCents, source: "dashboard",
  });
  if (!res.ok) return { ok: false, error: "Ese hueco de la semana que viene ya está ocupado — crea la cita a mano y elige otra hora" };
  await logAudit({ tenantId, actor: session.email, action: "booking.created", entity: "booking", entityId: res.booking.id, summary: `${src.client.name} · duplicada a ${fmtDateShort(start)} ${fmtTime(start)}` });
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard");
  return { ok: true, when: `${fmtDateShort(start)} ${fmtTime(start)}` };
}

/** Deshace un cambio de estado reciente (botón «Deshacer» del toast, lista-25 #10).
 * Solo revierte completed/no_show → su estado anterior, deshaciendo contadores. */
export async function undoBookingStatus(bookingId: string, previousStatus: string) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  if (!["pending", "confirmed"].includes(previousStatus)) return { ok: false, error: "Estado no reversible" };
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { client: true } });
  if (!booking) return { ok: false, error: "Cita no encontrada" };
  if (!ownsBooking(session, tenant, booking.barberId)) return { ok: false, error: "Solo puedes gestionar tus propias citas" };
  if (!["completed", "no_show"].includes(booking.status)) return { ok: false, error: "Ya no se puede deshacer" };

  if (booking.status === "completed") await revertVisit(db, booking.clientId, booking.priceCents);
  if (booking.status === "no_show") {
    await db.client.updateMany({ where: { id: booking.clientId, noShows: { gt: 0 } }, data: { noShows: { decrement: 1 } } });
  }
  await db.booking.updateMany({ where: { id: bookingId }, data: { status: previousStatus, confirmedAt: previousStatus === "confirmed" ? new Date() : null } });
  await logAudit({ tenantId, actor: session.email, action: "booking.undo", entity: "booking", entityId: bookingId, summary: `${booking.client.name} · deshecho ${booking.status} → ${previousStatus}` });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  return { ok: true };
}

/** Walk-in exprés (lista-25 #7): el que entra por la puerta, apuntado en dos toques.
 * Usa un cliente comodín por negocio («Cliente de paso») para no ensuciar la base;
 * el nombre real, si lo dan, va en la nota de la cita. */
export async function createWalkin(input: { serviceId: string; barberId: string; clientName?: string }) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  const perms = tenantPerms(tenant, session.role as Role);
  let barberId = input.barberId;
  if (session.role === "barber") {
    if (!perms.canCreateBookings) return { ok: false, error: "Tu perfil no puede crear citas — pídeselo al dueño" };
    if (!perms.seesAllCalendars) {
      if (!session.barberId) return { ok: false, error: "Tu usuario no está vinculado a un profesional" };
      barberId = session.barberId;
    }
  }
  const [service, barber] = await Promise.all([
    db.service.findFirst({ where: { id: input.serviceId } }),
    db.barber.findFirst({ where: { id: barberId }, select: { id: true } }),
  ]);
  if (!service) return { ok: false, error: "Servicio no encontrado" };
  if (!barber) return { ok: false, error: "Profesional no encontrado" };

  let walkin = await db.client.findFirst({ where: { phone: "walkin" } });
  if (!walkin) walkin = await db.client.create({ data: { tenantId, name: "Cliente de paso", phone: "walkin" } });

  const start = new Date(Math.floor(Date.now() / 60000) * 60000);
  const name = (input.clientName || "").trim().slice(0, 60);
  const res = await createBookingSafe(db, {
    tenantId, clientId: walkin.id, barberId, serviceId: input.serviceId,
    startAt: start, durationMin: service.durationMin, priceCents: service.priceCents,
    source: "walkin", notes: name ? `Walk-in: ${name}` : "Walk-in",
  });
  if (!res.ok) return { ok: false, error: "Ese profesional tiene el hueco ocupado ahora mismo — elige a otro" };
  await logAudit({ tenantId, actor: session.email, action: "booking.created", entity: "booking", entityId: res.booking.id, summary: `Walk-in${name ? ` (${name})` : ""} · ${service.name} · ${fmtTime(start)}` });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  return { ok: true, at: fmtTime(start) };
}
