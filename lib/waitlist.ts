import "server-only";
import { tenantDb, type TenantDb } from "./tenant-db";
import { isSlotFree, createBookingSafe } from "./booking/create";
import { withSerializableRetry } from "./db-retry";
import { sendWa, sendWaTemplate } from "./wa/send";
import { normalizePhone } from "./phone";
import { parseTemplates, tenantEmoji } from "./tenant";
import { prisma } from "./db";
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

    // Meta solo entrega texto libre dentro de la ventana de 24h del cliente
    // (fuera, el envío "triunfa" pero llega un status failed 131047 asíncrono y
    // el cliente JAMÁS ve la oferta — comprobado en la primera prueba real).
    // Hasta tener plantilla aprobada, quien puede RECIBIR va primero. Si nadie
    // tiene ventana abierta, se oferta igual al mejor (failUndeliveredOffer
    // recogerá el fallo y pasará el hueco al siguiente).
    const reachable = new Set<string>();
    const windowCutoff = Date.now() - 23.5 * 3600 * 1000;
    for (const c of eligible) {
      const lastIn = await tx.waMessage.findFirst({
        where: { direction: "in", conversation: { tenantId, phone: c.client.phone } },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });
      if (lastIn && lastIn.createdAt.getTime() > windowCutoff) reachable.add(c.id);
    }

    eligible.sort((a, b) => {
      const reachA = reachable.has(a.id) ? 1 : 0;
      const reachB = reachable.has(b.id) ? 1 : 0;
      if (reachA !== reachB) return reachB - reachA;
      const affA = a.barberId === barberId ? 1 : 0;
      const affB = b.barberId === barberId ? 1 : 0;
      if (affA !== affB) return affB - affA;
      if (a.priority !== b.priority) return b.priority - a.priority;
      // Fidelidad como desempate (decisión de negocio): a igual prioridad
      // manual, el hueco se ofrece antes al VIP y a quien más visitas tiene.
      const vipA = a.client.vip ? 1 : 0;
      const vipB = b.client.vip ? 1 : 0;
      if (vipA !== vipB) return vipB - vipA;
      if (a.client.visits !== b.client.visits) return b.client.visits - a.client.visits;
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

  const when = `${WEEKDAYS[startAt.getDay()].toLowerCase()} ${fmtDateShort(startAt)} a las ${fmtTime(startAt)}`;
  const msg =
    `¡Hola ${picked.client.name.split(" ")[0]}! ${await tenantEmoji(tenantId)} Se acaba de liberar un hueco para ` +
    `*${picked.service.name}* con *${barberName.split(" ")[0]}* el ${when}. ` +
    `¿Lo quieres? Responde *SÍ* y es tuyo.`;
  try {
    // ¿El elegido puede recibir texto libre (ventana de 24h abierta)? Si no y
    // hay plantilla de Meta aprobada configurada, la oferta va por plantilla —
    // la única vía que WhatsApp entrega en frío.
    const lastIn = await db.waMessage.findFirst({
      where: { direction: "in", conversation: { tenantId, phone: picked.client.phone } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const isReachable = !!lastIn && Date.now() - lastIn.createdAt.getTime() < 23.5 * 3600 * 1000;
    const tenantRow = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { templates: true, name: true } });
    const offerTpl = parseTemplates(tenantRow?.templates ?? "{}").offer;
    if (!isReachable && offerTpl) {
      await sendWaTemplate(
        tenantId,
        picked.client.phone,
        offerTpl,
        [picked.client.name.split(" ")[0], picked.service.name, barberName.split(" ")[0], when, tenantRow?.name ?? ""],
        msg,
        { clientId: picked.clientId, meta: { waitlistId: picked.id, offeredSlot: startAt.toISOString() } }
      );
    } else {
      await sendWa(tenantId, picked.client.phone, msg, { kind: "system", clientId: picked.clientId, meta: { waitlistId: picked.id, offeredSlot: startAt.toISOString() } });
    }
  } catch (e) {
    // El CAS ya reclamó la fila (status: 'offered'), pero la notificación real
    // falló (D1: sendWa ahora puede lanzar de verdad, p.ej. Meta 131047 fuera
    // de la ventana de 24h). Revertir a 'waiting' — dejarla 'offered' sin que
    // el cliente lo sepa la sacaría de circulación para siempre (nadie
    // responderá "SÍ" a una oferta que nunca llegó, y expireStaleOffers no la
    // tocaría hasta pasados 15 min como pronto). Mismo patrón que el fix de
    // runReminderField en lib/cron.ts.
    console.error(`waitlist: fallo notificando oferta a ${picked.client.phone} (tenant ${tenantId})`, e);
    await db.waitlist.updateMany({
      where: { id: picked.id, status: "offered" },
      data: { status: "waiting", offeredAt: null, offeredBookingSlot: null, offeredBarberId: null },
    }).catch(() => {});
    return null;
  }

  await logAudit({
    tenantId, actor: "Ruby", action: "gap.recovered", entity: "waitlist", entityId: picked.id,
    summary: `Hueco de ${fmtTime(startAt)} ofrecido a ${picked.client.name} (con ${barberName.split(" ")[0]})`,
  });

  return { waitlistId: picked.id, client: picked.client, barberId, barberName, serviceName: picked.service.name, slot: startAt, affinity: picked.barberId === barberId };
}

/** Recuperación automática de huecos: se llama al cancelar una cita. */
/** Respeta el interruptor del dueño: sin recuperación si está apagada. */
async function waitlistIsEnabled(tenantId: string): Promise<boolean> {
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waitlistEnabled: true } }).catch(() => null);
  return t?.waitlistEnabled !== false;
}

export async function recoverGapForBooking(tenantId: string, bookingId: string): Promise<OfferResult | null> {
  if (!(await waitlistIsEnabled(tenantId))) return null;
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

  // Fase 1: todo lo que puede fallar ANTES de que exista una reserva real —
  // aquí SÍ es correcto revertir a 'expired' en cualquier error. El límite
  // de esta fase es exactamente el ÉXITO de createBookingSafe: nada
  // posterior (ni siquiera marcar la propia fila 'filled') debe estar bajo
  // este revert-y-relanza, porque para entonces la reserva YA existe de
  // verdad y "revertir" mentiría sobre un recurso real (hallazgo de la
  // revisión adversarial de Gate D: un fallo del updateMany a 'filled' caía
  // aquí y marcaba 'expired' una oferta con una cita real ya creada).
  const created = await (async () => {
    try {
      const found = await db.waitlist.findFirst({ where: { id: waitlistId }, include: { client: true, service: true } });
      if (!found || !found.offeredBookingSlot) {
        await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
        return null;
      }
      const barberId = found.offeredBarberId ?? found.barberId;
      if (!barberId) {
        await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
        return null;
      }

      const start = found.offeredBookingSlot;
      const res = await createBookingSafe(db, {
        tenantId,
        clientId: found.clientId,
        barberId,
        serviceId: found.serviceId,
        startAt: start,
        durationMin: found.service.durationMin,
        priceCents: found.service.priceCents,
        source: "whatsapp",
        fromWaitlist: true,
      });
      if (!res.ok) {
        await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } });
        return null;
      }

      return { wl: found, booking: res.booking };
    } catch (e) {
      // No dejar la fila colgada en 'accepting' si algo inesperado revienta a mitad.
      await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "expired" } }).catch(() => {});
      throw e;
    }
  })();
  if (!created) return null;
  const { wl, booking } = created;

  // Fase 2: la reserva YA es real (createBookingSafe tuvo éxito). Nada de lo
  // que sigue — marcar 'filled', notificar, auditar — debe poder revertir la
  // fila a 'expired' ni relanzar: no hay nada real que "deshacer" a partir de
  // aquí, solo bookkeeping/notificación best-effort. Cada paso registra su
  // propio fallo con console.error y sigue adelante.
  try {
    await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "filled" } });
    // Y cualquier OTRA espera duplicada del mismo cliente para el mismo
    // servicio también queda satisfecha (evita ofertas de algo que ya tiene).
    await settleWaitlistForBooking(db, wl.clientId, wl.serviceId);
  } catch (e) {
    console.error(`waitlist: reserva creada (${booking.id}) pero fallo marcando la fila ${waitlistId} como 'filled' (tenant ${tenantId})`, e);
  }
  try {
    await sendWa(tenantId, wl.client.phone, `¡Hecho! ✅ Te esperamos el ${fmtDateShort(wl.offeredBookingSlot!)} a las ${fmtTime(wl.offeredBookingSlot!)}. ¡Hasta luego! ${await tenantEmoji(tenantId)}`, { clientId: wl.clientId });
  } catch (e) {
    console.error(`waitlist: reserva creada (${booking.id}) pero fallo notificando a ${wl.client.phone} (tenant ${tenantId})`, e);
  }
  await logAudit({ tenantId, actor: "Ruby", action: "gap.filled", entity: "booking", entityId: booking.id, summary: `Hueco recuperado y confirmado · ${wl.client.name} · ${fmtTime(wl.offeredBookingSlot!)}` });
  return booking;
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
export async function expireStaleOffers(tenantId: string, staleAfterMin?: number): Promise<{ expired: number; reoffered: number }> {
  const db = tenantDb(tenantId);
  if (staleAfterMin == null) {
    // Validez de la oferta configurable por el dueño (A3); 15 min por defecto.
    const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { offerTtlMin: true } }).catch(() => null);
    staleAfterMin = t?.offerTtlMin && t.offerTtlMin > 0 ? t.offerTtlMin : 15;
  }
  const now = Date.now();
  const cutoffMs = now - staleAfterMin * 60000;
  const offered = await db.waitlist.findMany({ where: { status: "offered" } });
  let expiredCount = 0;
  let reofferedCount = 0;
  for (const wl of offered) {
    if (!wl.offeredBookingSlot || !wl.offeredBarberId) continue;
    const slotPassed = wl.offeredBookingSlot.getTime() <= now;
    const stale = !!wl.offeredAt && wl.offeredAt.getTime() <= cutoffMs;
    if (!slotPassed && !stale) continue;

    const expired = await db.waitlist.updateMany({ where: { id: wl.id, status: "offered" }, data: { status: "expired" } });
    if (expired.count !== 1) continue; // otra invocación concurrente ya la procesó
    expiredCount++;

    if (!slotPassed) {
      const barber = await db.barber.findFirst({ where: { id: wl.offeredBarberId } });
      const reoffer = barber ? await offerGap(tenantId, wl.offeredBarberId, barber.name, wl.offeredBookingSlot).catch(() => null) : null;
      if (reoffer) reofferedCount++;
    }
  }
  return { expired: expiredCount, reoffered: reofferedCount };
}

/**
 * Meta reportó (status failed asíncrono, p.ej. 131047 "Re-engagement message")
 * que la oferta de hueco NO llegó al cliente: para Meta el envío "triunfó",
 * así que el revert síncrono de offerGap no salta y la fila queda 'offered'
 * fantasma — el cliente nunca vio nada y el hueco muere con ella. Aquí se
 * expira esa oferta y se pasa el hueco al siguiente candidato elegible.
 * Idempotente vía CAS (status: "offered"): una redelivery del mismo status de
 * Meta no reoferta dos veces.
 */
export async function failUndeliveredOffer(tenantId: string, rawPhone: string): Promise<boolean> {
  const db = tenantDb(tenantId);
  const phone = normalizePhone(rawPhone);
  const wl = await db.waitlist.findFirst({
    where: { status: "offered", client: { phone } },
    orderBy: { offeredAt: "desc" },
  });
  if (!wl || !wl.offeredBookingSlot || !wl.offeredBarberId) return false;
  const claimed = await db.waitlist.updateMany({ where: { id: wl.id, status: "offered" }, data: { status: "expired" } });
  if (claimed.count !== 1) return false;
  console.error(`waitlist: oferta no entregada a ${phone} (ventana 24h cerrada) — expirada, reofertando el hueco (tenant ${tenantId})`);
  if (wl.offeredBookingSlot.getTime() > Date.now()) {
    const barber = await db.barber.findFirst({ where: { id: wl.offeredBarberId } });
    if (barber) await offerGap(tenantId, wl.offeredBarberId, barber.name, wl.offeredBookingSlot).catch(() => null);
  }
  return true;
}

/**
 * El cliente ha CONSEGUIDO cita de un servicio → sus esperas de ese mismo
 * servicio se dan por satisfechas (waiting y offered pasan a 'filled').
 * Caso real que lo motivó: un cliente se apuntó a la lista y un minuto
 * después reservó por el bot — la fila 'waiting' seguía viva y habría
 * recibido ofertas de algo que ya tenía. Llamar tras crear cita con éxito
 * desde cualquier camino (bot, asistente, panel, aceptación de oferta).
 */
export async function settleWaitlistForBooking(db: TenantDb, clientId: string, serviceId: string): Promise<number> {
  const res = await db.waitlist.updateMany({
    where: { clientId, serviceId, status: { in: ["waiting", "offered"] } },
    data: { status: "filled" },
  });
  return res.count;
}

/** Alta manual/automática en la cola: crea la fila 'waiting'. */
export async function addToWaitlist(
  db: TenantDb,
  tenantId: string,
  input: { clientId: string; serviceId: string; barberId?: string | null; desiredDays?: number }
) {
  if (!(await waitlistIsEnabled(tenantId))) return { ok: false as const, error: "La lista de espera está desactivada" };
  // Las FK de Client/Service/Barber no incluyen tenantId: comprobar cada
  // relación con tenantDb evita crear filas híbridas entre barberías.
  const [client, service, barber] = await Promise.all([
    db.client.findFirst({ where: { id: input.clientId }, select: { id: true } }),
    db.service.findFirst({ where: { id: input.serviceId }, select: { id: true } }),
    input.barberId
      ? db.barber.findFirst({ where: { id: input.barberId }, select: { id: true } })
      : Promise.resolve(null),
  ]);
  if (!client || !service || (input.barberId && !barber)) {
    return { ok: false as const, error: "Cliente, servicio o profesional no válido" };
  }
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
