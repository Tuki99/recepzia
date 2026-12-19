import "server-only";
import { greetingFor, isBotOpen, closedMessageFor, canCancelBooking, aiNoticeFor } from "../receptionist";
import { verticalOf } from "../vertical";
import { tenantDb, type TenantDb } from "../tenant-db";
import { getTenant } from "../tenant";
import { recordIncoming, sendWa } from "../wa/send";
import { availableSlots } from "../booking/slots";
import { createBookingSafe } from "../booking/create";
import { acceptWaitlistOffer, recoverGapForBooking, expireStaleOffers, addToWaitlist } from "../waitlist";
import { logAudit } from "../audit";
import { detectIntent, detectIntentRules, isOfferAcceptance, cleanClientName, detectOptOut, type Intent } from "./nlu";
import { tryAgentTurn, botProviderEnabled } from "./agent";

// Re-export: tests y otros módulos la importaban de aquí antes de moverla a nlu.ts.
export { cleanClientName };
import { normalizePhone } from "../phone";
import { eur, fmtTime, fmtDateShort, WEEKDAYS } from "../constants";

interface BotContext {
  lastClosedNoticeAt?: number; // última vez que avisamos de "cerrado" (anti-spam)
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

/** Emoji del sector del negocio (💈 en barbería, 🦷 en dental…). */
async function emojiOf(tenantId: string): Promise<string> {
  return verticalOf((await getTenant(tenantId)) ?? {}).emoji;
}

function parseCtx(s: string): BotContext {
  try { return JSON.parse(s) as BotContext; } catch { return {}; }
}

export async function handleIncomingMessage(
  tenantId: string,
  rawPhone: string,
  text: string,
  opts: { waMessageId?: string; /** simulador del panel: no cuenta para el cupo */ simulated?: boolean } = {}
): Promise<{ replies: string[] }> {
  const db = tenantDb(tenantId);
  const replies: string[] = [];
  // Normalizado UNA vez aquí y propagado al resto: un cliente dado de alta en
  // el panel (formato con espacios) y el mismo número escribiendo por WhatsApp
  // (E.164 puro) deben resolver al MISMO cliente, no duplicarlo.
  const phone = normalizePhone(rawPhone);
  // Caducidad perezosa de ofertas de lista de espera (sin cron todavía —
  // Fase C): se cuela en cualquier mensaje entrante del tenant.
  await expireStaleOffers(tenantId).catch(() => {});
  const conv = await recordIncoming(tenantId, phone, text, null, opts.waMessageId);
  // D2: reintento de Meta del MISMO message.id -> recordIncoming ya detectó
  // el duplicado por la constraint única y no creó nada nuevo. No reprocesar
  // (evita reservas/cancelaciones dobles si Meta reenvía el mismo evento).
  if (!conv) return { replies: [] };
  const client = conv.clientId
    ? await db.client.findFirst({ where: { id: conv.clientId } })
    : await db.client.findFirst({ where: { phone } });
  const ctx = parseCtx(conv.context);


  // sendWa ahora puede lanzar (D1: los fallos reales de Meta ya no se tragan
  // en silencio dentro de sendViaMeta). Los ~15 manejadores de este archivo
  // no están escritos para ser seguros ante una excepción a mitad de turno
  // (algunos hacen setState() DESPUÉS de say(), y una excepción sin atrapar
  // aquí dejaría la conversación a medias). say() sigue el mismo criterio que
  // tenía sendViaMeta antes de D1 para ESTE camino en concreto: registra el
  // fallo y continúa, en vez de propagarlo — a diferencia de cron.ts o
  // waitlist.ts, que SÍ llaman a sendWa directamente (sin pasar por say) y
  // SÍ necesitan la excepción real para poder revertir su propio estado.
  // Aviso de IA (Reglamento de IA, art. 50): va delante de la PRIMERA respuesta
  // del bot en cada conversación, sea cual sea (saludo, cerrado, agente…). El
  // CAS sobre aiNoticeAt garantiza que se manda una sola vez aunque lleguen
  // dos mensajes a la vez. BOT_AI_NOTICE=off lo desactiva (solo para los tests
  // que comprueban textos exactos).
  let noticeChecked = !!conv.aiNoticeAt || process.env.BOT_AI_NOTICE === "off";
  const sendRaw = async (msg: string) => {
    try {
      await sendWa(tenantId, phone, msg, { clientId: client?.id });
    } catch (e) {
      console.error(`bot: fallo enviando WhatsApp a ${phone} (tenant ${tenantId})`, e);
    }
    replies.push(msg);
  };
  const say: Say = async (msg) => {
    if (!noticeChecked) {
      noticeChecked = true;
      const claimed = await db.waConversation.updateMany({ where: { id: conv.id, aiNoticeAt: null }, data: { aiNoticeAt: new Date() } });
      if (claimed.count === 1) {
        const t = await getTenant(tenantId);
        await sendRaw(aiNoticeFor({ name: t?.name || "el negocio", botName: t?.botName || "", vertical: t?.vertical }));
      }
    }
    try {
      await sendWa(tenantId, phone, msg, { clientId: client?.id });
    } catch (e) {
      console.error(`bot: fallo enviando WhatsApp a ${phone} (tenant ${tenantId})`, e);
    }
    replies.push(msg);
  };

  if (conv.botPaused) return { replies: [] };

  // Cliente bloqueado (manual o por abuso): el mensaje queda registrado pero
  // el bot no responde — la despedida ya se le envió al bloquearlo, y el
  // dueño puede desbloquearlo desde su ficha.
  if (client?.blocked) return { replies: [] };

  // BAJA / ALTA de recordatorios y reseñas: antes que el horario y que el
  // agente, para que funcione siempre y sin gastar IA.
  const opt = detectOptOut(text);
  if (opt) {
    if (client) {
      await db.client.updateMany({ where: { id: client.id }, data: { waOptOutAt: opt === "out" ? new Date() : null } });
      await logAudit({ tenantId, actor: "bot", action: opt === "out" ? "client.optout" : "client.optin", entity: "client", entityId: client.id, summary: opt === "out" ? "Baja de recordatorios por WhatsApp" : "Alta de recordatorios por WhatsApp" });
    }
    await say(opt === "out"
      ? "Hecho ✅ No te enviaremos más recordatorios ni mensajes automáticos. Si quieres volver a recibirlos, escribe *ALTA*. Puedes seguir escribiéndonos cuando quieras."
      : "Hecho ✅ Volverás a recibir los recordatorios de tus citas. Escribe *BAJA* si cambias de idea.");
    return { replies };
  }

  // Horario de atención de la recepcionista (A3): fuera de horario responde
  // el mensaje de cerrado — una vez cada 2h por conversación, sin spamear.
  {
    const tenantFull = await getTenant(tenantId);
    if (tenantFull && !isBotOpen({ botSchedule: tenantFull.botSchedule || "", timezone: tenantFull.timezone })) {
      const last = Number(ctx.lastClosedNoticeAt || 0);
      if (Date.now() - last > 2 * 3600_000) {
        await say(closedMessageFor({ name: tenantFull.name, botName: tenantFull.botName || "", botClosedMessage: tenantFull.botClosedMessage || "", vertical: tenantFull.vertical }));
        await setState(db, conv.id, conv.state, { ...ctx, lastClosedNoticeAt: Date.now() });
      }
      return { replies };
    }
  }

  // Con el agente IA habilitado, el pre-análisis usa SOLO reglas (gratis y
  // determinista): la comprensión de lenguaje natural ya la pone el agente, y
  // la capa LLM del NLU aquí sería una llamada de pago redundante por mensaje.
  const nlu = botProviderEnabled() ? detectIntentRules(text) : await detectIntent(text, conv.state);

  // 1) ¿Acepta una oferta de hueco pendiente? (no si está a mitad de OTRA reserva)
  // Además de "affirm" puro, isOfferAcceptance cubre las respuestas naturales a
  // "¿quieres este hueco?" que las reglas generales malinterpretan: "sí quiero"
  // y "quiero ese hueco" caían en `book` (arrancaban una reserva NUEVA con la
  // oferta pendiente delante), y "sí claro"/"vale!" dependían del LLM. Solo se
  // aplica si de verdad hay una oferta `offered` para ese teléfono (el findFirst
  // de abajo) — sin oferta, el mensaje sigue su flujo normal.
  if ((nlu.intent === "affirm" || isOfferAcceptance(text)) && !BOOKING_STATES.has(conv.state)) {
    const offer = await db.waitlist.findFirst({ where: { client: { phone }, status: "offered" }, orderBy: { offeredAt: "desc" } });
    if (offer) {
      // Defensa en profundidad: acceptWaitlistOffer solo debería lanzar ya
      // para el caso raro de un fallo genuino de BD ANTES de crear la
      // reserva (un fallo de notificación DESPUÉS ya no relanza, ver su
      // propio comentario) — pero si algo inesperado se escapa igual, no
      // debe tirar TODO handleIncomingMessage (y con él, el resto de
      // mensajes del mismo lote del webhook); se trata como "no se pudo".
      const booking = await acceptWaitlistOffer(tenantId, offer.id).catch((e) => {
        console.error(`bot: fallo inesperado aceptando oferta ${offer.id} (tenant ${tenantId})`, e);
        return null;
      });
      if (booking) {
        // acceptWaitlistOffer YA envía la confirmación real por sendWa (única
        // fuente del ENVÍO — no volver a llamar sendWa/say aquí, duplicaría el
        // WhatsApp real). Reflejar el mismo texto en `replies` sin reenviar,
        // para que el simulador (que sí pinta `replies`) no se quede en blanco.
        replies.push(`¡Hecho! ✅ Te esperamos el ${fmtDateShort(booking.startAt)} a las ${fmtTime(booking.startAt)}. ¡Hasta luego! ${await emojiOf(tenantId)}`);
      } else {
        // Antes el bot se quedaba MUDO aquí (caducada/ocupada entretanto) — avisar.
        await say("Uy, ese hueco ya se ha ocupado o ha caducado 😕 ¿Te busco otro? Escribe *cita*.");
      }
      await setState(db, conv.id, "IDLE", {});
      return { replies };
    }
  }

  // 1.5) Capa de IA conversacional (si está activada por env). Solo fuera de
  // los flujos guiados de reglas: un BOOK_* a medias lo termina el motor de
  // reglas. Si el agente no está disponible, falla, o se agotó el presupuesto
  // diario, tryAgentTurn devuelve null y TODO sigue por reglas en este mismo
  // turno — el cliente nunca se queda sin respuesta.
  if (!BOOKING_STATES.has(conv.state)) {
    const ai = await tryAgentTurn({ tenantId, db, conv, client, phone, text, countQuota: !opts.simulated }).catch((e) => {
      console.error(`bot-ia: fallo inesperado del agente (tenant ${tenantId})`, e);
      return null;
    });
    if (ai) {
      await say(ai.answer);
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
  await say(greetingFor(
    { name: tenant?.name || "el negocio", botName: tenant?.botName || "", botGreeting: tenant?.botGreeting || "", vertical: tenant?.vertical },
    name ? name.split(" ")[0] : null
  ));
  return { replies };
}

async function startBooking(tenantId: string, db: TenantDb, convId: string, say: Say, replies: string[]) {
  const services = await db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const list = services.map((s, i) => `${i + 1}. *${s.name}* · ${s.durationMin} min · €${eur(s.priceCents)}`).join("\n");
  await setState(db, convId, "BOOK_SERVICE", {});
  const vt = verticalOf((await getTenant(tenantId)) ?? {});
  await say(`Genial ${vt.emoji} ¿Qué te hacemos?\n\n${list}\n\nResponde con el número o el nombre.`);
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
      const added = await addToWaitlist(db, tenantId, { clientId: client.id, serviceId: ctx.serviceId, barberId: chosen?.id ?? null });
      await setState(db, convId, "IDLE", {});
      if (added && "ok" in added && added.ok === false) {
        await say("Ahora mismo no veo huecos libres próximos 😕 Prueba con otro día u otra hora.");
      } else {
        await say("Ahora mismo no veo huecos libres próximos 😕 Te apunto en la lista de espera y te aviso en cuanto se libere uno. 📋");
      }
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

// El cliente pide otra fecha/hora en lenguaje natural ("el martes que viene a
// las 2") estando en la elección de hueco. Antes el "2" se tragaba como opción
// 2 y se reservaba OTRA cosa en silencio — el fallo más caro posible del bot.
const DATE_WISH = /\b(lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo|mañana|pasado mañana|semana|que viene|proxima|próxima|a las \d|por la tarde|por la mañana|mas tarde|más tarde|otro dia|otro día)\b/i;

async function handleSlotChoice(tenantId: string, db: TenantDb, convId: string, phone: string, client: { id: string; name: string } | null, text: string, opt: number | undefined, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.slots || !ctx.slots.length) return startBooking(tenantId, db, convId, say, replies);
  const slot = ctx.slots[(opt ?? 0) - 1];
  if (!slot) {
    if (DATE_WISH.test(text)) {
      await say("De momento estos son los huecos que te puedo ofrecer 🙏 Respóndeme con el *número* del que te venga bien, o escribe *cancelar* y lo dejamos para otro momento.");
      return { replies };
    }
    await say("Dime el número del hueco que prefieres 🙏");
    return { replies };
  }
  const newCtx: BotContext = { ...ctx, slotIso: slot.iso, barberId: slot.barberId, barberName: slot.barberName };
  if (client) return createBooking(tenantId, db, convId, client.id, newCtx, say, replies);
  await setState(db, convId, "BOOK_NAME", newCtx);
  await say("¡Casi! ¿A nombre de quién pongo la cita?");
  return { replies };
}

async function handleNameAndCreate(tenantId: string, db: TenantDb, convId: string, phone: string, text: string, ctx: BotContext, say: Say, replies: string[]) {
  const name = cleanClientName(text);
  if (!name) {
    await say("Solo el nombre, porfa 😊 ¿A nombre de quién pongo la cita?");
    return { replies };
  }
  // Si la ficha ya existe (creada desde el panel a mitad de flujo, o carrera
  // entre dos mensajes), reutilizarla: el @@unique(tenantId, phone) haría
  // reventar el create y dejaría la conversación atascada en este estado.
  const existing = await db.client.findFirst({ where: { phone } });
  const client = existing
    ? await db.client.update({ where: { id: existing.id }, data: existing.name ? {} : { name } })
    : await db.client.create({ data: { tenantId, name, phone } });
  await db.waConversation.updateMany({ where: { id: convId }, data: { clientId: client.id } });
  return createBooking(tenantId, db, convId, client.id, ctx, say, replies);
}

async function handleWaitlistName(tenantId: string, db: TenantDb, convId: string, phone: string, text: string, ctx: BotContext, say: Say, replies: string[]) {
  if (!ctx.serviceId) {
    await setState(db, convId, "IDLE", {});
    await say("Uy, se me ha liado algo. Escribe *cita* para volver a intentarlo.");
    return { replies };
  }
  const name = cleanClientName(text);
  if (!name) {
    await say("Solo el nombre, porfa 😊 ¿A nombre de quién te apunto?");
    return { replies };
  }
  // Si la ficha ya existe (creada desde el panel a mitad de flujo, o carrera
  // entre dos mensajes), reutilizarla: el @@unique(tenantId, phone) haría
  // reventar el create y dejaría la conversación atascada en este estado.
  const existing = await db.client.findFirst({ where: { phone } });
  const client = existing
    ? await db.client.update({ where: { id: existing.id }, data: existing.name ? {} : { name } })
    : await db.client.create({ data: { tenantId, name, phone } });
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
  const { notifyTenant } = await import("../telegram");
  await notifyTenant(tenantId, `📅 Cita nueva por WhatsApp: ${ctx.serviceName} con ${ctx.barberName?.split(" ")[0]} · ${fmtTime(start)}`);
  await say(`¡Reservado! ✅\n\n*${ctx.serviceName}* con *${ctx.barberName?.split(" ")[0]}*\n📅 ${WEEKDAYS[start.getDay()]} ${fmtDateShort(start)} · ${fmtTime(start)}\n💶 €${eur(ctx.priceCents ?? 0)}\n\nTe recuerdo el día antes. ¡Nos vemos! ${await emojiOf(tenantId)}`);
  return { replies };
}

async function listAppointments(db: TenantDb, phone: string, clientId: string | null, say: Say, replies: string[]) {
  const cid = clientId ?? (await db.client.findFirst({ where: { phone } }))?.id;
  if (!cid) { await say("No encuentro citas a tu nombre. ¿Quieres reservar una? Escribe *cita* 📅"); return { replies }; }
  const upcoming = await db.booking.findMany({ where: { clientId: cid, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } }, include: { service: true, barber: true }, orderBy: { startAt: "asc" }, take: 5 });
  if (!upcoming.length) { await say("No tienes citas próximas. ¿Reservamos una? Escribe *cita* 📅"); return { replies }; }
  const list = upcoming.map((b) => `• *${WEEKDAYS[b.startAt.getDay()]} ${fmtDateShort(b.startAt)}* · ${fmtTime(b.startAt)} · ${b.service.name} con ${b.barber.name.split(" ")[0]}`).join("\n");
  await say(`Tus próximas citas:\n\n${list}`);
  return { replies };
}

async function startCancel(tenantId: string, db: TenantDb, phone: string, clientId: string | null, say: Say, replies: string[]) {
  const cid = clientId ?? (await db.client.findFirst({ where: { phone } }))?.id;
  const next = cid ? await db.booking.findFirst({ where: { clientId: cid, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } }, include: { service: true, barber: true }, orderBy: { startAt: "asc" } }) : null;
  if (!next) { await say("No veo ninguna cita próxima que cancelar 🤔"); return { replies }; }
  {
    const t = await getTenant(tenantId);
    if (t && !canCancelBooking({ cancelWindowHours: t.cancelWindowHours || 0 }, next.startAt)) {
      await say(`Uy — tu cita es dentro de poco y ya no puedo cancelarla por aquí (se puede hasta ${t.cancelWindowHours}h antes). Llama al local y lo vemos: ${t.phone || "pregunta en recepción"}. 🙏`);
      return { replies };
    }
  }
  await db.booking.updateMany({ where: { id: next.id }, data: { status: "cancelled", cancelledAt: new Date() } });
  await logAudit({ tenantId, actor: "Ruby", action: "booking.cancelled", entity: "booking", entityId: next.id, summary: `Cancelada por WhatsApp · ${fmtTime(next.startAt)}` });
  const { notifyTenant: tgCancel } = await import("../telegram");
  await tgCancel(tenantId, `❌ Cancelación por WhatsApp: la cita de las ${fmtTime(next.startAt)} queda libre. Se intenta recolocar el hueco con la lista de espera.`);
  await recoverGapForBooking(tenantId, next.id).catch(() => null);
  await say(`Hecho, he cancelado tu cita del *${fmtDateShort(next.startAt)} a las ${fmtTime(next.startAt)}*. Si quieres, reservamos otra cuando te venga bien ${await emojiOf(tenantId)}`);
  return { replies };
}

async function sendInfo(tenantId: string, db: TenantDb, say: Say, replies: string[]) {
  const tenant = await getTenant(tenantId);
  const services = await db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, take: 6 });
  const prices = services.map((s) => `• ${s.name}: €${eur(s.priceCents)}`).join("\n");
  await say(`*${tenant?.name || "El negocio"}* ${verticalOf(tenant ?? {}).emoji}\n📍 ${tenant?.address || ""}, ${tenant?.city || ""}\n📞 ${tenant?.phone || ""}\n\n*Precios:*\n${prices}\n\n¿Te reservo una cita? Escribe *cita*.`);
  return { replies };
}
