import "server-only";
import { tenantDb, type TenantDb } from "./tenant-db";
import { isSlotFree, createBookingSafe } from "./booking/create";
import { withSerializableRetry } from "./db-retry";
import { sendWa } from "./wa/send";
import { logAudit } from "./audit";
import { fmtTime, fmtDateShort, WEEKDAYS } from "./constants";

interface OfferResult {
  waitlistId: string;
  client: { id: string; name: string; phone: string };
  barberId: string;
  barberName: string;
  serviceName: string;
  slot: Date;
  affinity: boolean;
}

/**
 * Núcleo compartido: busca al mejor candidato de la cola para un hueco concreto
 * (barberId, startAt) y le oferta. Un candidato es ELEGIBLE solo si:
 *  1) el barbero del hueco ofrece su servicio deseado (join BarberService) — antes
 *     no se comprobaba y podía ofertarse un servicio que ese barbero no presta;
 *  2) la duración de su servicio CABE en el hueco sin chocar con la siguiente cita
 *     de ese barbero (isSlotFree) — antes solo se miraba la ventana temporal.
 * El barbero de la reserva SIEMPRE es el del hueco que se liberó (barberId aquí),
 * nunca el `barberId` preferido del candidato (que es solo señal de afinidad para
 * el orden) — usarlo al revés reservaría con el barbero equivocado.
 *
 * CONCURRENCIA: el chequeo "¿ya hay oferta viva para este slot?" + la selección
 * del candidato + el CAS que lo marca 'offered' van dentro de la MISMA
 * transacción Serializable (withSerializableRetry). Sin esto, dos invocaciones
 * concurrentes de offerGap para el MISMO hueco (p.ej. dos llamadas a
 * recoverGapForBooking para la misma cancelación, o una redelivery del webhook
 * de Meta procesando el mismo evento dos veces) podían pasar ambas el chequeo
 * "sin oferta todavía" antes de que ninguna hubiera confirmado, y acabar
 * ofertando el MISMO hueco a DOS clientes distintos — reproducido y confirmado
 * en revisión adversarial antes de este fix. Los efectos de red (sendWa,
 * logAudit) van FUERA de la transacción, solo si de verdad se ofertó algo.
 * Usado tanto al cancelar una cita (recoverGapForBooking) como al re-ofertar
 * tras caducar una oferta sin respuesta (expireStaleOffers).
 */
async function offerGap(tenantId: string, barberId: string, barberName: string, startAt: Date): Promise<OfferResult | null> {
  const db = tenantDb(tenantId);

  const picked = await withSerializableRetry(db, async (tx) => {
    // ¿Ya hay una oferta viva para este mismo hueco? (evita duplicar la oferta)
    const already = await tx.waitlist.findFirst({ where: { status: "offered", offeredBarberId: barberId, offeredBookingSlot: startAt } });
    if (already) return null;

    const candidates = await tx.waitlist.findMany({
      where: {
        status: "waiting",
        desiredFrom: { lte: startAt },
        desiredTo: { gte: startAt },
        OR: [{ barberId }, { barberId: null }, { flexible: true }],
      },
      include: { client: true, service: true },
    });
    if (!candidates.length) return null;

    const eligible: typeof candidates = [];
    for (const c of candidates) {
      const offers = await tx.barberService.findFirst({ where: { barberId, serviceId: c.serviceId } });
      if (!offers) continue;
      if (!(await isSlotFree(tx, barberId, startAt, c.service.durationMin))) continue;
      eligible.push(c);
    }
    if (!eligible.length) return null;

    eligible.sort((a, b) => {
      const affA = a.barberId === barberId ? 1 : 0;
      const affB = b.barberId === barberId ? 1 : 0;
      if (affA !== affB) return affB - affA;
      if (a.priority !== b.priority) return b.priority - a.priority;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

    const best = eligible[0];
    // CAS: solo confirma si SIGUE en 'waiting' (nadie más se la quedó primero).
    const claimed = await tx.waitlist.updateMany({
      where: { id: best.id, status: "waiting" },
      data: { status: "offered", offeredAt: new Date(), offeredBookingSlot: startAt, offeredBarberId: barberId },
    });
    if (claimed.count !== 1) return null;
    return best;
  });

  if (!picked) return null;

  const when = `${WEEKDAYS[startAt.getDay()]} ${fmtDateShort(startAt)} a las ${fmtTime(startAt)}`;
  const msg =
    `¡Hola ${picked.client.name.split(" ")[0]}! 💈 Se acaba de liberar un hueco para ` +
    `*${picked.service.name}* con *${barberName.split(" ")[0]}* el ${when}. ` +
    `¿Lo quieres? Responde *SÍ* y es tuyo.`;
  await sendWa(tenantId, picked.client.phone, msg, { kind: "system", clientId: picked.clientId, meta: { waitlistId: picked.id, offeredSlot: startAt.toISOString() } });

  await logAudit({
    tenantId, actor: "Ruby", action: "gap.recovered", entity: "waitlist", entityId: picked.id,
    summary: `Hueco de ${fmtTime(startAt)} ofrecido a ${picked.client.name} (con ${barberName.split(" ")[0]})`,
  });

  return { waitlistId: picked.id, client: picked.client, barberId, barberName, serviceName: picked.service.name, slot: startAt, affinity: picked.barberId === barberId };
}

/** Recuperación automática de huecos: se llama al cancelar una cita. */
export async function recoverGapForBooking(tenantId: string, bookingId: string): Promise<OfferResult | null> {
  const db = tenantDb(tenantId);
  const booking = await db.booking.findFirst({ where: { id: bookingId }, include: { barber: true } });
  if (!booking) return null;
  return offerGap(tenantId, booking.barberId, booking.barber.name, booking.startAt);
}

/**
 * El cliente responde "SÍ" a una oferta. El barbero de la reserva es SIEMPRE el
 * del hueco ofertado (offeredBarberId), nunca el `barberId` preferido de la fila
 * (que solo sirvió para ordenar candidatos) — antes se abortaba si `barberId` era
 * null aunque `offeredBarberId` existiera, dejando al bot mudo.
 *
 * CONCURRENCIA: primero "reclama" la oferta con un CAS atómico
 * (offered -> accepting); si dos "SÍ" llegan casi a la vez para la MISMA oferta
 * (doble tap, o redelivery del webhook de Meta), solo uno gana el claim — el
 * otro devuelve null de inmediato sin tocar nada más, así que nunca puede pisar
 * un 'filled' ya escrito por el ganador. Crea la cita vía createBookingSafe
 * (atómico, con su propio recheck): si el hueco ya no está libre, la oferta
 * queda 'expired' y devuelve null para que quien llame avise al cliente.
 */
export async function acceptWaitlistOffer(tenantId: string, waitlistId: string) {
  const db = tenantDb(tenantId);

  const claimed = await db.waitlist.updateMany({ where: { id: waitlistId, status: "offered" }, data: { status: "accepting" } });
  if (claimed.count !== 1) return null; // ya reclamada por otra invocación, caducada, o no existe

  try {
    const wl = await db.waitlist.findFirst({ where: { id: waitlistId }, include: { client: true, service: true } });
    if (!wl || !wl.offeredBookingSlot) {
      await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
      return null;
    }
    const barberId = wl.offeredBarberId ?? wl.barberId;
    if (!barberId) {
      await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
      return null;
    }

    const start = wl.offeredBookingSlot;
    const res = await createBookingSafe(db, {
      tenantId,
      clientId: wl.clientId,
      barberId,
      serviceId: wl.serviceId,
      startAt: start,
      durationMin: wl.service.durationMin,
      priceCents: wl.service.priceCents,
      source: "whatsapp",
      fromWaitlist: true,
    });
    if (!res.ok) {
      await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
      return null;
    }

    await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "filled" } });
    await sendWa(tenantId, wl.client.phone, `¡Hecho! ✅ Te esperamos el ${fmtDateShort(start)} a las ${fmtTime(start)}. ¡Hasta luego! 💈`, { clientId: wl.clientId });
    await logAudit({ tenantId, actor: "Ruby", action: "gap.filled", entity: "booking", entityId: res.booking.id, summary: `Hueco recuperado y confirmado · ${wl.client.name} · ${fmtTime(start)}` });
    return res.booking;
  } catch (e) {
    // No dejar la fila colgada en 'accepting' si algo inesperado revienta a mitad.
    await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } }).catch(() => {});
    throw e;
  }
}

/**
 * Ofertas 'offered' que llevan demasiado sin respuesta (o cuyo hueco ya pasó)
 * dejan de bloquear la cola: si el hueco ya pasó, se descarta sin reofertar
 * (evita reofertar algo imposible de honrar); si solo caducó por tiempo y el
 * hueco sigue en el futuro, se reoferta al siguiente candidato elegible.
 * CAS en la transición a 'expired' (where incluye status:"offered"): si dos
 * invocaciones concurrentes (dos mensajes casi simultáneos del tenant, o una
 * redelivery del webhook) procesan la misma fila caducada, solo una gana el
 * CAS y por tanto solo una reoferta — la otra ve count!==1 y no hace nada más.
 * Invocación perezosa (no hay cron todavía — Fase C): al inicio de cada mensaje
 * entrante y al cargar la página de waitlist. Latencia best-effort hasta el cron.
 */
export async function expireStaleOffers(tenantId: string, staleAfterMin = 15): Promise<void> {
  const db = tenantDb(tenantId);
  const now = Date.now();
  const cutoffMs = now - staleAfterMin * 60000;
  const offered = await db.waitlist.findMany({ where: { status: "offered" } });
  for (const wl of offered) {
    if (!wl.offeredBookingSlot || !wl.offeredBarberId) continue;
    const slotPassed = wl.offeredBookingSlot.getTime() <= now;
    const stale = !!wl.offeredAt && wl.offeredAt.getTime() <= cutoffMs;
    if (!slotPassed && !stale) continue;

    const expired = await db.waitlist.updateMany({ where: { id: wl.id, status: "offered" }, data: { status: "expired" } });
    if (expired.count !== 1) continue; // otra invocación concurrente ya la procesó

    if (!slotPassed) {
      const barber = await db.barber.findFirst({ where: { id: wl.offeredBarberId } });
      if (barber) await offerGap(tenantId, wl.offeredBarberId, barber.name, wl.offeredBookingSlot).catch(() => null);
    }
  }
}

/** Alta manual/automática en la cola: crea la fila 'waiting'. */
export async function addToWaitlist(
  db: TenantDb,
  tenantId: string,
  input: { clientId: string; serviceId: string; barberId?: string | null; desiredDays?: number }
) {
  const desiredFrom = new Date();
  const desiredTo = new Date(desiredFrom.getTime() + (input.desiredDays ?? 14) * 86400000);
  return db.waitlist.create({
    data: {
      tenantId,
      clientId: input.clientId,
      serviceId: input.serviceId,
      barberId: input.barberId ?? null,
      flexible: !input.barberId,
      desiredFrom,
      desiredTo,
      status: "waiting",
    },
  });
}
