import "server-only";
import { tenantDb, type TenantDb } from "../tenant-db";
import { getTenant } from "../tenant";
import { recordIncoming, sendWa } from "../wa/send";
import { availableSlots } from "../booking/slots";
import { createBookingSafe } from "../booking/create";
import { acceptWaitlistOffer, recoverGapForBooking, expireStaleOffers, addToWaitlist } from "../waitlist";
import { logAudit } from "../audit";
import { detectIntent, type Intent } from "./nlu";
import { normalizePhone } from "../phone";
import { eur, fmtTime, fmtDateShort, WEEKDAYS } from "../constants";

interface BotContext {
  serviceId?: string;
  serviceName?: string;
  durationMin?: number;
  priceCents?: number;
  barberId?: string | null;
  barberName?: string;
  slots?: { iso: string; label: string; barberId: string; barberName: string }[];
  slotIso?: string;
}
type Say = (m: string) => Promise<void>;

// Estados del flujo de reserva: si la conversación está en uno de ellos, un "sí"
// es la confirmación DE ESE PASO (p.ej. el hueco elegido), no la aceptación de
// una oferta de lista de espera — no interceptar ahí (evita secuestrar el flujo).
const BOOKING_STATES = new Set(["BOOK_SERVICE", "BOOK_BARBER", "BOOK_SLOT", "BOOK_NAME", "BOOK_WAITLIST_NAME"]);

function parseCtx(s: string): BotContext {
  try { return JSON.parse(s) as BotContext; } catch { return {}; }
}

export async function handleIncomingMessage(tenantId: string, rawPhone: string, text: string): Promise<{ replies: string[] }> {
  const db = tenantDb(tenantId);
  const replies: string[] = [];
  // Normalizado UNA vez aquí y propagado al resto: un cliente dado de alta en
  // el panel (formato con espacios) y el mismo número escribiendo por WhatsApp
  // (E.164 puro) deben resolver al MISMO cliente, no duplicarlo.
  const phone = normalizePhone(rawPhone);
  // Caducidad perezosa de ofertas de lista de espera (sin cron todavía —
  // Fase C): se cuela en cualquier mensaje entrante del tenant.
  await expireStaleOffers(tenantId).catch(() => {});
  const conv = await recordIncoming(tenantId, phone, text);
  const client = conv.clientId
    ? await db.client.findFirst({ where: { id: conv.clientId } })
    : await db.client.findFirst({ where: { phone } });
  const ctx = parseCtx(conv.context);

  const say: Say = async (msg) => { await sendWa(tenantId, phone, msg, { clientId: client?.id }); replies.push(msg); };

  if (conv.botPaused) return { replies: [] };

  const nlu = await detectIntent(text, conv.state);

  // 1) ¿Acepta una oferta de hueco pendiente? (no si está a mitad de OTRA reserva)
  if (nlu.intent === "affirm" && !BOOKING_STATES.has(conv.state)) {
    const offer = await db.waitlist.findFirst({ where: { client: { phone }, status: "offered" }, orderBy: { offeredAt: "desc" } });
    if (offer) {
      const booking = await acceptWaitlistOffer(tenantId, offer.id);
      if (booking) {
        // acceptWaitlistOffer YA envía la confirmación real por sendWa (única
        // fuente del ENVÍO — no volver a llamar sendWa/say aquí, duplicaría el
        // WhatsApp real). Reflejar el mismo texto en `replies` sin reenviar,
        // para que el simulador (que sí pinta `replies`) no se quede en blanco.
        replies.push(`¡Hecho! ✅ Te esperamos el ${fmtDateShort(booking.startAt)} a las ${fmtTime(booking.startAt)}. ¡Hasta luego! 💈`);
      } else {
        // Antes el bot se quedaba MUDO aquí (caducada/ocupada entretanto) — avisar.
        await say("Uy, ese hueco ya se ha ocupado o ha caducado 😕 ¿Te busco otro? Escribe *cita*.");
      }
      await setState(db, conv.id, "IDLE", {});
      return { replies };
    }
  }

  // 2) Enrutado por estado del flujo
  switch (conv.state) {
    case "BOOK_SERVICE": return handleServiceChoice(tenantId, db, conv.id, text, nlu.optionHint, ctx, say, replies);
    case "BOOK_BARBER": return handleBarberChoice(tenantId, db, conv.id, phone, client, text, nlu.optionHint, ctx, say, replies);
    case "BOOK_SLOT": return handleSlotChoice(tenantId, db, conv.id, phone, client, text, nlu.optionHint, ctx, say, replies);
    case "BOOK_NAME": return handleNameAndCreate(tenantId, db, conv.id, phone, text, ctx, say, replies);
    case "BOOK_WAITLIST_NAME": return handleWaitlistName(tenantId, db, conv.id, phone, text, ctx, say, replies);
  }

  // 3) Desde IDLE. El saludo (sendGreeting) pinta un menú numerado 1-4, pero un
  // número suelto sin palabra clave (ej. "3") caía en intent "unknown" y el bot
  // repetía el saludo en vez de actuar — mapear los números del propio menú.
  const GREETING_MENU: Partial<Record<number, Intent>> = { 1: "book", 2: "my_appointments", 3: "cancel", 4: "info" };
  const idleIntent: Intent =
    nlu.intent === "unknown" && nlu.optionHint !== undefined && GREETING_MENU[nlu.optionHint]
      ? (GREETING_MENU[nlu.optionHint] as Intent)
      : nlu.intent;
  switch (idleIntent) {
    case "book": return startBooking(tenantId, db, conv.id, say, replies);
    case "my_appointments": return listAppointments(db, phone, client?.id ?? null, say, replies);
    case "cancel": return startCancel(tenantId, db, phone, client?.id ?? null, say, replies);
    case "info": return sendInfo(tenantId, db, say, replies);
    case "human":
      await db.waConversation.updateMany({ where: { id: conv.id }, data: { botPaused: true } });
      await say("Claro, aviso al equipo para que te atienda en persona en cuanto pueda. 🙌");
      return { replies };
    default: return sendGreeting(tenantId, client?.name ?? null, say, replies);
  }
}

async function setState(db: TenantDb, convId: string, state: string, context: BotContext) {
  await db.waConversation.updateMany({ where: { id: convId }, data: { state, context: JSON.stringify(context) } });
}

async function sendGreeting(tenantId: string, name: string | null, say: Say, replies: string[]) {
  const tenant = await getTenant(tenantId);
  const hi = name ? `¡Hola ${name.split(" ")[0]}! 👋` : "¡Hola! 👋";
  await say(`${hi} Soy *Ruby*, la recepcionista de ${tenant?.name || "la barbería"}. Puedo ayudarte a:\n\n1️⃣ Reservar una cita\n2️⃣ Ver tus citas\n3️⃣ Cancelar o cambiar\n4️⃣ Horario y precios\n\nDime qué necesitas o escríbeme directamente (ej. "quiero un corte el viernes").`);
  return { replies };
}

async function startBooking(tenantId: string, db: TenantDb, convId: string, say: Say, replies: string[]) {
  const services = await db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const list = services.map((s, i) => `${i + 1}. *${s.name}* · ${s.durationMin} min · €${eur(s.priceCents)}`).join("\n");
  await setState(db, convId, "BOOK_SERVICE", {});
  await say(`Genial 💈 ¿Qué te hacemos?\n\n${list}\n\nResponde con el número o el nombre.`);
  return { replies };
}

async function handleServiceChoice(tenantId: string, db: TenantDb, convId: string, text: string, opt: number | undefined, ctx: BotContext, say: Say, replies: string[]) {
  const services = await db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  let svc = opt ? services[opt - 1] : undefined;
  if (!svc) { const t = text.toLowerCase(); svc = services.find((s) => t.includes(s.name.toLowerCase().split(" ")[0])); }
  if (!svc) { await say("No te he pillado 🙈 Dime el número del servicio de la lista, por favor."); return { replies }; }
  const barbers = await db.barber.findMany({ where: { active: true, services: { some: { serviceId: svc.id } } }, orderBy: { sortOrder: "asc" } });
  await setState(db, convId, "BOOK_BARBER", { serviceId: svc.id, serviceName: svc.name, durationMin: svc.durationMin, priceCents: svc.priceCents });
  const list = barbers.map((b, i) => `${i + 1}. *${b.name.split(" ")[0]}* · ${b.title}`).join("\n");
  await say(`Perfecto, *${svc.name}*. ¿Con quién?\n\n0. Me da igual / el primero libre\n${list}`);
  return { replies };
}

async function handleBarberChoice(tenantId: string, db: TenantDb, convId: string, phone: string, client: { id: string; name: string } | null, text: string, opt: number | undefined, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.serviceId || !ctx.durationMin) return startBooking(tenantId, db, convId, say, replies);
  const barbers = await db.barber.findMany({ where: { active: true, services: { some: { serviceId: ctx.serviceId } } }, orderBy: { sortOrder: "asc" } });
  let chosen: { id: string; name: string } | null = null;
  if (opt === 0) chosen = null;
  else if (opt && barbers[opt - 1]) chosen = barbers[opt - 1];
  else { const t = text.toLowerCase(); const f = barbers.find((b) => t.includes(b.name.toLowerCase().split(" ")[0])); if (f) chosen = f; }

  const tenant = await getTenant(tenantId);
  const step = tenant?.slotStepMin ?? 15;
  const targets = chosen ? barbers.filter((b) => b.id === chosen!.id) : barbers;
  const collected: { iso: string; label: string; barberId: string; barberName: string }[] = [];
  for (let off = 0; off < 10 && collected.length < 12; off++) {
    const d = new Date(); d.setDate(d.getDate() + off);
    for (const b of targets) {
      const slots = await availableSlots(tenantId, b.id, ctx.durationMin, d, step);
      for (const s of slots) { collected.push({ iso: s.start.toISOString(), label: s.label, barberId: b.id, barberName: b.name }); if (collected.length >= 12) break; }
    }
  }
  collected.sort((a, b) => new Date(a.iso).getTime() - new Date(b.iso).getTime());
  const slots = collected.slice(0, 6);
  if (!slots.length) {
    // Sin huecos: apuntar en la lista de espera en vez de solo decir "te avisamos"
    // y no hacer nada (era la función estrella muerta — nada poblaba la cola).
    if (client) {
      await addToWaitlist(db, tenantId, { clientId: client.id, serviceId: ctx.serviceId, barberId: chosen?.id ?? null });
      await setState(db, convId, "IDLE", {});
      await say("Ahora mismo no veo huecos libres próximos 😕 Te apunto en la lista de espera y te aviso en cuanto se libere uno. 📋");
    } else {
      await setState(db, convId, "BOOK_WAITLIST_NAME", { ...ctx, barberId: chosen?.id ?? null });
      await say("Ahora mismo no veo huecos libres próximos 😕 Te apunto en la lista de espera para avisarte en cuanto se libere uno. ¿A nombre de quién?");
    }
    return { replies };
  }

  await setState(db, convId, "BOOK_SLOT", { ...ctx, barberId: chosen?.id ?? null, barberName: chosen?.name, slots });
  const list = slots.map((s, i) => { const d = new Date(s.iso); return `${i + 1}. *${WEEKDAYS[d.getDay()]} ${fmtDateShort(d)}* · ${s.label} · ${s.barberName.split(" ")[0]}`; }).join("\n");
  await say(`Estos son los próximos huecos:\n\n${list}\n\n¿Cuál te viene bien? (número)`);
  return { replies };
}

async function handleSlotChoice(tenantId: string, db: TenantDb, convId: string, phone: string, client: { id: string; name: string } | null, text: string, opt: number | undefined, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.slots || !ctx.slots.length) return startBooking(tenantId, db, convId, say, replies);
  const slot = ctx.slots[(opt ?? 0) - 1];
  if (!slot) { await say("Dime el número del hueco que prefieres 🙏"); return { replies }; }
  const newCtx: BotContext = { ...ctx, slotIso: slot.iso, barberId: slot.barberId, barberName: slot.barberName };
  if (client) return createBooking(tenantId, db, convId, client.id, newCtx, say, replies);
  await setState(db, convId, "BOOK_NAME", newCtx);
  await say("¡Casi! ¿A nombre de quién pongo la cita?");
  return { replies };
}

async function handleNameAndCreate(tenantId: string, db: TenantDb, convId: string, phone: string, text: string, ctx: BotContext, say: Say, replies: string[]) {
  const name = text.trim().slice(0, 60);
  const client = await db.client.create({ data: { tenantId, name, phone } });
  await db.waConversation.updateMany({ where: { id: convId }, data: { clientId: client.id } });
  return createBooking(tenantId, db, convId, client.id, ctx, say, replies);
}

async function handleWaitlistName(tenantId: string, db: TenantDb, convId: string, phone: string, text: string, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.serviceId) {
    await setState(db, convId, "IDLE", {});
    await say("Uy, se me ha liado algo. Escribe *cita* para volver a intentarlo.");
    return { replies };
  }
  const name = text.trim().slice(0, 60);
  const client = await db.client.create({ data: { tenantId, name, phone } });
  await db.waConversation.updateMany({ where: { id: convId }, data: { clientId: client.id } });
  await addToWaitlist(db, tenantId, { clientId: client.id, serviceId: ctx.serviceId, barberId: ctx.barberId ?? null });
  await setState(db, convId, "IDLE", {});
  await say(`¡Listo, ${name.split(" ")[0]}! Te he apuntado en la lista de espera y te aviso por aquí en cuanto se libere un hueco. 📋`);
  return { replies };
}

async function createBooking(tenantId: string, db: TenantDb, convId: string, clientId: string, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.serviceId || !ctx.barberId || !ctx.slotIso || !ctx.durationMin) {
    await setState(db, convId, "IDLE", {});
    await say("Uy, se me ha liado algo. ¿Reservamos de nuevo? Escribe *cita*.");
    return { replies };
  }
  const start = new Date(ctx.slotIso);
  const res = await createBookingSafe(db, { tenantId, clientId, barberId: ctx.barberId, serviceId: ctx.serviceId, startAt: start, durationMin: ctx.durationMin, priceCents: ctx.priceCents ?? 0, source: "whatsapp" });
  await setState(db, convId, "IDLE", {});
  if (!res.ok) {
    await say("Vaya, justo acaban de coger ese hueco 😕 ¿Probamos con otro? Escribe *cita*.");
    return { replies };
  }
  const booking = res.booking;
  await logAudit({ tenantId, actor: "Ruby", action: "booking.created", entity: "booking", entityId: booking.id, summary: `Cita por WhatsApp · ${ctx.serviceName} con ${ctx.barberName?.split(" ")[0]} · ${fmtTime(start)}` });
  await say(`¡Reservado! ✅\n\n*${ctx.serviceName}* con *${ctx.barberName?.split(" ")[0]}*\n📅 ${WEEKDAYS[start.getDay()]} ${fmtDateShort(start)} · ${fmtTime(start)}\n💶 €${eur(ctx.priceCents ?? 0)}\n\nTe recuerdo el día antes. ¡Nos vemos! 💈`);
  return { replies };
}

async function listAppointments(db: TenantDb, phone: string, clientId: string | null, say: Say, replies: string[]) {
  const cid = clientId ?? (await db.client.findFirst({ where: { phone } }))?.id;
  if (!cid) { await say("No encuentro citas a tu nombre. ¿Quieres reservar una? Escribe *cita* 💈"); return { replies }; }
  const upcoming = await db.booking.findMany({ where: { clientId: cid, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } }, include: { service: true, barber: true }, orderBy: { startAt: "asc" }, take: 5 });
  if (!upcoming.length) { await say("No tienes citas próximas. ¿Reservamos una? Escribe *cita* 💈"); return { replies }; }
  const list = upcoming.map((b) => `• *${WEEKDAYS[b.startAt.getDay()]} ${fmtDateShort(b.startAt)}* · ${fmtTime(b.startAt)} · ${b.service.name} con ${b.barber.name.split(" ")[0]}`).join("\n");
  await say(`Tus próximas citas:\n\n${list}`);
  return { replies };
}

async function startCancel(tenantId: string, db: TenantDb, phone: string, clientId: string | null, say: Say, replies: string[]) {
  const cid = clientId ?? (await db.client.findFirst({ where: { phone } }))?.id;
  const next = cid ? await db.booking.findFirst({ where: { clientId: cid, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } }, include: { service: true, barber: true }, orderBy: { startAt: "asc" } }) : null;
  if (!next) { await say("No veo ninguna cita próxima que cancelar 🤔"); return { replies }; }
  await db.booking.updateMany({ where: { id: next.id }, data: { status: "cancelled", cancelledAt: new Date() } });
  await logAudit({ tenantId, actor: "Ruby", action: "booking.cancelled", entity: "booking", entityId: next.id, summary: `Cancelada por WhatsApp · ${fmtTime(next.startAt)}` });
  await recoverGapForBooking(tenantId, next.id).catch(() => null);
  await say(`Hecho, he cancelado tu cita del *${fmtDateShort(next.startAt)} a las ${fmtTime(next.startAt)}*. Si quieres, reservamos otra cuando te venga bien 💈`);
  return { replies };
}

async function sendInfo(tenantId: string, db: TenantDb, say: Say, replies: string[]) {
  const tenant = await getTenant(tenantId);
  const services = await db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, take: 6 });
  const prices = services.map((s) => `• ${s.name}: €${eur(s.priceCents)}`).join("\n");
  await say(`*${tenant?.name || "Barbería"}* 💈\n📍 ${tenant?.address || ""}, ${tenant?.city || ""}\n📞 ${tenant?.phone || ""}\n\n*Precios:*\n${prices}\n\n¿Te reservo una cita? Escribe *cita*.`);
  return { replies };
}
