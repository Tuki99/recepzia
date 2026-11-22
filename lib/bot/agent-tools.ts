// Ruby — herramientas del agente conversacional de WhatsApp (cliente final).
// Distintas de lib/ai/tools.ts (asistente del dashboard, rol staff): estas van
// SIEMPRE scoped al cliente de la conversación (phone/clientId del ctx) y
// NUNCA llaman a sendWa — el único mensaje saliente es la respuesta del agente
// vía say(). Mutaciones auditadas con actor "Ruby (IA)".
import "server-only";
import { canCancelBooking } from "../receptionist";
import { prisma } from "../db";
import { TZDate } from "@date-fns/tz";
import type { TenantDb } from "../tenant-db";
import type { AiTool, ToolCtx } from "../ai/tools";
import { availableSlots } from "../booking/slots";
import { createBookingSafe, rescheduleSafe } from "../booking/create";
import { recoverGapForBooking, addToWaitlist, settleWaitlistForBooking } from "../waitlist";
import { logAudit } from "../audit";
import { cleanClientName } from "./nlu";

export interface BotToolCtx extends ToolCtx {
  phone: string;
  clientId: string | null; // mutable: crear_cita/apuntar_lista_espera lo rellenan al crear la ficha
  convId: string;
  tz: string;
  stepMin: number;
}

// ── helpers ──────────────────────────────────────────────────────────────────

function parseLocalDateTime(dateStr: unknown, timeStr: unknown, tz: string): Date | null {
  const dm = String(dateStr ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = String(timeStr ?? "").match(/^(\d{1,2}):(\d{2})$/);
  if (!dm || !tm) return null;
  // La hora del cliente es hora LOCAL del negocio → interpretar en su TZ, no
  // en la del contenedor (que corre en UTC).
  const d = new Date(new TZDate(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2], 0, tz).getTime());
  return isNaN(d.getTime()) ? null : d;
}

function localDay(dateStr: unknown, tz: string): Date | null {
  const dm = String(dateStr ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dm) return null;
  const d = new Date(new TZDate(+dm[1], +dm[2] - 1, +dm[3], 12, 0, 0, tz).getTime());
  return isNaN(d.getTime()) ? null : d;
}

function fmtLocal(d: Date, tz: string): { fecha: string; dia_semana: string; hora: string } {
  return {
    fecha: new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d),
    dia_semana: new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long" }).format(d),
    hora: new Intl.DateTimeFormat("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d),
  };
}

function localHour(d: Date, tz: string): number {
  return parseInt(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(d), 10);
}

async function findService(db: TenantDb, name?: unknown) {
  const q = String(name ?? "").trim();
  if (!q) return null;
  const all = await db.service.findMany({ where: { active: true } });
  const t = q.toLowerCase();
  return all.find((s) => s.name.toLowerCase() === t) || all.find((s) => s.name.toLowerCase().includes(t) || t.includes(s.name.toLowerCase())) || null;
}

async function findBarber(db: TenantDb, name?: unknown) {
  const q = String(name ?? "").trim();
  if (!q) return null;
  const all = await db.barber.findMany({ where: { active: true } });
  const t = q.toLowerCase();
  return all.find((b) => b.name.toLowerCase().split(" ")[0] === t.split(" ")[0]) || all.find((b) => b.name.toLowerCase().includes(t)) || null;
}

/** Barberos activos que ofrecen el servicio (opcionalmente filtrados a uno). */
async function eligibleBarbers(db: TenantDb, serviceId: string, barberName?: unknown) {
  const one = await findBarber(db, barberName);
  const list = await db.barber.findMany({
    where: { active: true, services: { some: { serviceId } }, ...(one ? { id: one.id } : {}) },
    orderBy: { sortOrder: "asc" },
  });
  return { list, requestedNotFound: !!String(barberName ?? "").trim() && !one };
}

/** "juan pérez gómez" → "Juan Pérez Gómez" (los clientes escriben en minúsculas). */
function titleCase(name: string): string {
  return name.replace(/\S+/g, (w) => (w.length > 2 || !/^(de|la|el|del|di|da)$/i.test(w) ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase()));
}

/** Crea o actualiza la ficha del cliente y la vincula a la conversación. */
async function upsertClient(c: BotToolCtx, rawName: string): Promise<{ id: string; name: string } | { error: string }> {
  const cleaned = cleanClientName(rawName);
  if (!cleaned) return { error: "eso no parece un nombre; pídele nombre y apellidos" };
  const name = titleCase(cleaned);
  if (c.clientId) {
    await c.db.client.updateMany({ where: { id: c.clientId }, data: { name } });
    return { id: c.clientId, name };
  }
  const existing = await c.db.client.findFirst({ where: { phone: c.phone } });
  const client = existing
    ? (await c.db.client.updateMany({ where: { id: existing.id }, data: { name } }), existing)
    : await c.db.client.create({ data: { tenantId: c.tenantId, name, phone: c.phone } });
  await c.db.waConversation.updateMany({ where: { id: c.convId }, data: { clientId: client.id } });
  c.clientId = client.id; // visible para el resto de tools del mismo turno
  return { id: client.id, name };
}

/** Ficha del cliente para tools que la exigen (crea con clientName si no existe). */
async function ensureClient(c: BotToolCtx, clientName?: unknown): Promise<{ id: string } | { error: string }> {
  if (c.clientId) return { id: c.clientId };
  const raw = String(clientName ?? "");
  if (!raw.trim()) return { error: "cliente nuevo: pídele nombre y apellidos y regístralo con registrar_cliente" };
  return upsertClient(c, raw);
}

/** Agrupa slots contiguos (paso stepMin) en franjas "HH:MM-HH:MM" legibles. */
function groupIntoRanges(starts: Date[], stepMin: number, tz: string): string[] {
  if (!starts.length) return [];
  const sorted = [...starts].sort((a, b) => a.getTime() - b.getTime());
  const hhmm = (d: Date) => new Intl.DateTimeFormat("es-ES", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const ranges: string[] = [];
  let from = sorted[0];
  let last = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur && cur.getTime() - last.getTime() <= stepMin * 60000) {
      last = cur;
      continue;
    }
    ranges.push(from.getTime() === last.getTime() ? hhmm(from) : `${hhmm(from)}-${hhmm(last)}`);
    if (cur) { from = cur; last = cur; }
  }
  return ranges;
}

// ── tools ────────────────────────────────────────────────────────────────────

/** Solo disponible si el negocio activó el bloqueo automático por abuso. */
const ABUSE_TOOL: AiTool = {
  name: "bloquear_por_abuso",
  description:
    "Bloquea al cliente de esta conversación por faltas de respeto REITERADAS. Úsala SOLO después de haberle avisado con educación en un mensaje anterior y de que haya vuelto a faltar al respeto. Despídete con serenidad en tu respuesta (indicando que queda bloqueado y que puede dirigirse al local si cree que es un error).",
  mutates: true,
  input_schema: { type: "object", properties: { motivo: { type: "string", description: "resumen breve del abuso" } } },
  run: async (args, ctx) => {
    const c = ctx as BotToolCtx;
    let clientId = c.clientId;
    if (!clientId) {
      const client = await c.db.client.create({ data: { tenantId: c.tenantId, name: "Cliente bloqueado", phone: c.phone } });
      await c.db.waConversation.updateMany({ where: { id: c.convId }, data: { clientId: client.id } });
      clientId = client.id;
      c.clientId = client.id;
    }
    await c.db.client.updateMany({ where: { id: clientId }, data: { blocked: true } });
    await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "client.autoblock", entity: "client", entityId: clientId, summary: `Bloqueo automático por abuso${args.motivo ? ` · ${String(args.motivo).slice(0, 80)}` : ""}` });
    return { ok: true, nota: "cliente bloqueado; el dueño puede desbloquearlo desde su ficha" };
  },
};

export function getBotTools(opts: { allowAbuseBlock?: boolean } = {}): AiTool[] {
  const extra = opts.allowAbuseBlock ? [ABUSE_TOOL] : [];
  return [
    ...extra,
    {
      name: "buscar_huecos",
      description:
        "Huecos REALES disponibles para un servicio. Única fuente de verdad de la disponibilidad: nunca digas horas sin consultarla. Con `date` (YYYY-MM-DD) busca ese día; sin `date`, los próximos días. `partOfDay` filtra mañana/tarde.",
      input_schema: {
        type: "object",
        properties: {
          serviceName: { type: "string", description: "nombre del servicio, p.ej. Corte" },
          date: { type: "string", description: "YYYY-MM-DD (opcional)" },
          barberName: { type: "string", description: "profesional concreto (opcional)" },
          partOfDay: { type: "string", enum: ["mañana", "tarde"] },
        },
        required: ["serviceName"],
      },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        const service = await findService(c.db, args.serviceName);
        if (!service) return { error: "no tenemos ese servicio; consulta la lista de servicios" };
        const { list: barbers, requestedNotFound } = await eligibleBarbers(c.db, service.id, args.barberName);
        if (requestedNotFound) return { error: "no hay ningún profesional con ese nombre; pregunta al cliente o busca sin profesional" };
        if (!barbers.length) return { sin_huecos: true, sugerencia: "nadie ofrece ese servicio ahora mismo; ofrece la lista de espera si el cliente quiere" };

        const days: Date[] = [];
        if (args.date) {
          const day = localDay(args.date, c.tz);
          if (!day) return { error: "fecha inválida, usa YYYY-MM-DD" };
          days.push(day);
        } else {
          const now = Date.now();
          for (let off = 0; off < 10; off++) days.push(new Date(now + off * 86400000));
        }

        // Devuelve FRANJAS agrupadas por día y profesional ("10:00-13:45"), no
        // listas de slots de 15 min — el agente comunica rangos legibles
        // ("por la mañana de 10 a 13:45") y concreta la hora con el cliente.
        const porDia: { fecha: string; dia_semana: string; profesionales: { nombre: string; franjas: string[] }[] }[] = [];
        let daysWithSlots = 0;
        for (const day of days) {
          const pros: { nombre: string; franjas: string[] }[] = [];
          for (const b of barbers) {
            const slots = await availableSlots(c.tenantId, b.id, service.durationMin, day, c.stepMin);
            const filtered = slots.filter((s) => {
              const h = localHour(s.start, c.tz);
              if (args.partOfDay === "mañana" && h >= 14) return false;
              if (args.partOfDay === "tarde" && h < 14) return false;
              return true;
            });
            const franjas = groupIntoRanges(filtered.map((s) => s.start), c.stepMin, c.tz);
            if (franjas.length) pros.push({ nombre: b.name.split(" ")[0], franjas });
          }
          if (pros.length) {
            const f = fmtLocal(day, c.tz);
            porDia.push({ fecha: f.fecha, dia_semana: f.dia_semana, profesionales: pros });
            daysWithSlots++;
            if (daysWithSlots >= 3 && !args.date) break; // 3 días con hueco bastan para proponer
          }
        }
        if (!porDia.length) return { sin_huecos: true, sugerencia: "ofrece al cliente apuntarse a la lista de espera para avisarle si se libera algo (solo apúntalo si acepta)" };
        return {
          disponibilidad: porDia,
          nota: "las franjas son horas de INICIO posibles (cada " + c.stepMin + " min); comunica rangos, no listes cada hora",
          servicio: service.name, duracion_min: service.durationMin, precio_eur: service.priceCents / 100,
        };
      },
    },
    {
      name: "registrar_cliente",
      description:
        "Guarda o corrige el nombre del cliente en su ficha. Llámala EN CUANTO el cliente diga su nombre (pide nombre y apellidos), y también si te corrige ('no soy Paco, soy Javier'). La ficha es la ÚNICA fuente de verdad del nombre: nunca cambies cómo llamas al cliente por otras palabras de la conversación.",
      mutates: true,
      input_schema: {
        type: "object",
        properties: { nombreCompleto: { type: "string", description: "nombre y apellidos tal como los dio el cliente" } },
        required: ["nombreCompleto"],
      },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        const res = await upsertClient(c, String(args.nombreCompleto ?? ""));
        if ("error" in res) return res;
        return { ok: true, nombre_guardado: res.name, nota: res.name.split(/\s+/).length < 2 ? "solo dio el nombre de pila; si surge natural, pídele también el apellido" : undefined };
      },
    },
    {
      name: "crear_cita",
      description:
        "Crea la cita DEL CLIENTE de esta conversación. Llámala SOLO después de que el cliente haya confirmado explícitamente servicio, día, hora y profesional. La hora debe venir de buscar_huecos.",
      mutates: true,
      input_schema: {
        type: "object",
        properties: {
          serviceName: { type: "string" },
          date: { type: "string", description: "YYYY-MM-DD" },
          time: { type: "string", description: "HH:MM (hora local del negocio)" },
          barberName: { type: "string", description: "profesional (opcional: cualquiera libre)" },
          clientName: { type: "string", description: "obligatorio si el cliente aún no tiene ficha" },
        },
        required: ["serviceName", "date", "time"],
      },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        const service = await findService(c.db, args.serviceName);
        if (!service) return { error: "servicio no encontrado" };
        const start = parseLocalDateTime(args.date, args.time, c.tz);
        if (!start) return { error: "fecha u hora inválidas (usa YYYY-MM-DD y HH:MM)" };
        if (start.getTime() < Date.now()) return { error: "esa hora ya ha pasado" };
        const who = await ensureClient(c, args.clientName);
        if ("error" in who) return who;

        const { list: barbers, requestedNotFound } = await eligibleBarbers(c.db, service.id, args.barberName);
        if (requestedNotFound) return { error: "profesional no encontrado" };
        if (!barbers.length) return { error: "nadie ofrece ese servicio" };

        // Intentar en orden: el hueco puede estar libre solo con uno de ellos.
        for (const b of barbers) {
          const res = await createBookingSafe(c.db, {
            tenantId: c.tenantId, clientId: who.id, barberId: b.id, serviceId: service.id,
            startAt: start, durationMin: service.durationMin, priceCents: service.priceCents, source: "whatsapp",
          });
          if (res.ok) {
            const f = fmtLocal(start, c.tz);
            // Si estaba en lista de espera de este servicio, su espera queda satisfecha
            await settleWaitlistForBooking(c.db, who.id, service.id).catch(() => null);
            await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "booking.created", entity: "booking", entityId: res.booking.id, summary: `Cita por WhatsApp (IA) · ${service.name} con ${b.name.split(" ")[0]} · ${f.fecha} ${f.hora}` });
          const { notifyTenant } = await import("../telegram");
          await notifyTenant(c.tenantId, `📅 Cita nueva por WhatsApp: ${service.name} con ${b.name.split(" ")[0]} · ${f.fecha} ${f.hora}`);
            return { ok: true, cita: { servicio: service.name, barbero: b.name.split(" ")[0], ...f, precio_eur: service.priceCents / 100 } };
          }
        }
        const alt = await availableSlots(c.tenantId, barbers[0].id, service.durationMin, start, c.stepMin);
        return { ok: false, error: "esa hora ya no está libre", alternativas: alt.slice(0, 6).map((s) => fmtLocal(s.start, c.tz)) };
      },
    },
    {
      name: "mis_citas",
      description: "Próximas citas del cliente de esta conversación.",
      input_schema: { type: "object", properties: {} },
      run: async (_args, ctx) => {
        const c = ctx as BotToolCtx;
        if (!c.clientId) return { citas: [], nota: "cliente sin ficha todavía" };
        const list = await c.db.booking.findMany({
          where: { clientId: c.clientId, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } },
          include: { service: true, barber: true }, orderBy: { startAt: "asc" }, take: 5,
        });
        return { citas: list.map((b) => ({ ...fmtLocal(b.startAt, c.tz), servicio: b.service.name, barbero: b.barber.name.split(" ")[0] })) };
      },
    },
    {
      name: "confirmar_mi_cita",
      description:
        "Confirma la asistencia del cliente a su próxima cita (típicamente al responder SÍ a un recordatorio). Si ya estaba confirmada, devuelve ya_confirmada para que respondas '¡te esperamos!'.",
      mutates: true,
      input_schema: { type: "object", properties: {} },
      run: async (_args, ctx) => {
        const c = ctx as BotToolCtx;
        if (!c.clientId) return { error: "este cliente no tiene citas registradas" };
        const b = await c.db.booking.findFirst({
          where: { clientId: c.clientId, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } },
          include: { service: true, barber: true }, orderBy: { startAt: "asc" },
        });
        if (!b) return { error: "no tiene citas próximas que confirmar" };
        const f = fmtLocal(b.startAt, c.tz);
        if (b.status === "confirmed" && b.confirmedAt) {
          return { ok: true, ya_confirmada: true, cita: { servicio: b.service.name, barbero: b.barber.name.split(" ")[0], ...f } };
        }
        await c.db.booking.updateMany({ where: { id: b.id }, data: { status: "confirmed", confirmedAt: new Date() } });
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "booking.confirmed", entity: "booking", entityId: b.id, summary: `Asistencia confirmada por WhatsApp · ${f.fecha} ${f.hora}` });
        return { ok: true, cita: { servicio: b.service.name, barbero: b.barber.name.split(" ")[0], ...f } };
      },
    },
    {
      name: "cancelar_mi_cita",
      description: "Cancela una cita DEL CLIENTE de esta conversación. Llámala SOLO tras confirmación explícita. Si tiene varias citas y no sabes cuál, pásale `date` o pregunta.",
      mutates: true,
      input_schema: { type: "object", properties: { date: { type: "string", description: "YYYY-MM-DD de la cita a cancelar (si tiene varias)" } } },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        if (!c.clientId) return { error: "este cliente no tiene citas registradas" };
        const upcoming = await c.db.booking.findMany({
          where: { clientId: c.clientId, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } },
          include: { service: true, barber: true }, orderBy: { startAt: "asc" },
        });
        if (!upcoming.length) return { error: "no tiene citas próximas" };
        let target = upcoming[0];
        if (args.date) {
          const hit = upcoming.find((b) => fmtLocal(b.startAt, c.tz).fecha === String(args.date));
          if (!hit) return { error: "no hay cita ese día", citas: upcoming.map((b) => fmtLocal(b.startAt, c.tz)) };
          target = hit;
        } else if (upcoming.length > 1) {
          return { varias: true, citas: upcoming.map((b) => ({ ...fmtLocal(b.startAt, c.tz), servicio: b.service.name })), nota: "pregunta cuál quiere cancelar y repite con date" };
        }
        {
          const t = await prisma.tenant.findUnique({ where: { id: c.tenantId }, select: { cancelWindowHours: true, phone: true } });
          if (t && !canCancelBooking({ cancelWindowHours: t.cancelWindowHours || 0 }, target.startAt)) {
            return { error: `la cita es demasiado pronto: solo se puede cancelar hasta ${t.cancelWindowHours}h antes. Sugiérele llamar al local${t.phone ? ` (${t.phone})` : ""}.` };
          }
        }
        await c.db.booking.updateMany({ where: { id: target.id }, data: { status: "cancelled", cancelledAt: new Date() } });
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "booking.cancelled", entity: "booking", entityId: target.id, summary: `Cancelada por WhatsApp (IA) · ${fmtLocal(target.startAt, c.tz).hora}` });
        const { notifyTenant } = await import("../telegram");
        await notifyTenant(c.tenantId, `❌ Cancelación por WhatsApp: la cita de las ${fmtLocal(target.startAt, c.tz).hora} queda libre.`);
        await recoverGapForBooking(c.tenantId, target.id).catch(() => null);
        return { ok: true, cancelada: { ...fmtLocal(target.startAt, c.tz), servicio: target.service.name, barbero: target.barber.name.split(" ")[0] } };
      },
    },
    {
      name: "recordar_sobre_cliente",
      description: "Guarda una observación CORTA y objetiva sobre el cliente de esta conversación (preferencias estables: profesional favorito, franja preferida, hábitos de puntualidad, alergias de producto). NUNCA datos sensibles ni juicios.",
      mutates: true,
      input_schema: { type: "object", properties: { nota: { type: "string", description: "la observación, máx 200 caracteres" } }, required: ["nota"] },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        if (!c.clientId) return { error: "sin ficha de cliente aún" };
        const nota = String(args.nota || "").trim().slice(0, 200);
        if (nota.length < 3) return { error: "nota vacía" };
        const cl = await c.db.client.findFirst({ where: { id: c.clientId }, select: { botNotes: true } });
        const prev = (cl?.botNotes || "").split("\n").filter(Boolean);
        if (prev.some((n) => n.toLowerCase().includes(nota.toLowerCase().slice(0, 40)))) return { ok: true, nota: "ya lo recordaba" };
        const next = [...prev, `• ${nota}`].slice(-8).join("\n"); // máx 8 notas, las más recientes
        await c.db.client.updateMany({ where: { id: c.clientId }, data: { botNotes: next } });
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "client.bot_note", entity: "client", entityId: c.clientId, summary: `Recepcionista recuerda: ${nota.slice(0, 80)}` }).catch(() => {});
        return { ok: true, guardada: nota };
      },
    },
    {
      name: "reprogramar_mi_cita",
      description: "Mueve la próxima cita DEL CLIENTE a nuevo día/hora. Llámala SOLO tras confirmación explícita y con una hora validada por buscar_huecos.",
      mutates: true,
      input_schema: {
        type: "object",
        properties: { newDate: { type: "string" }, newTime: { type: "string" }, barberName: { type: "string" } },
        required: ["newDate", "newTime"],
      },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        if (!c.clientId) return { error: "este cliente no tiene citas registradas" };
        const b = await c.db.booking.findFirst({
          where: { clientId: c.clientId, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } },
          include: { service: true, barber: true }, orderBy: { startAt: "asc" },
        });
        if (!b) return { error: "no tiene citas próximas" };
        const newStart = parseLocalDateTime(args.newDate, args.newTime, c.tz);
        if (!newStart) return { error: "fecha u hora inválidas" };
        const barber = (await findBarber(c.db, args.barberName)) || b.barber;
        const rr = await rescheduleSafe(c.db, { bookingId: b.id, barberId: barber.id, newStart, durationMin: b.service.durationMin });
        if (!rr.ok) {
          const alt = await availableSlots(c.tenantId, barber.id, b.service.durationMin, newStart, c.stepMin);
          return { ok: false, error: "esa hora no está libre", alternativas: alt.slice(0, 6).map((s) => fmtLocal(s.start, c.tz)) };
        }
        const f = fmtLocal(newStart, c.tz);
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "booking.rescheduled", entity: "booking", entityId: b.id, summary: `Movida por WhatsApp (IA) → ${f.fecha} ${f.hora}` });
        return { ok: true, movida: { servicio: b.service.name, barbero: barber.name.split(" ")[0], ...f } };
      },
    },
    {
      name: "apuntar_lista_espera",
      description:
        "Apunta al cliente a la lista de espera para avisarle si se libera un hueco. Llámala SOLO después de habérselo ofrecido y de que haya aceptado EXPLÍCITAMENTE. Nunca lo apuntes por iniciativa propia.",
      mutates: true,
      input_schema: {
        type: "object",
        properties: {
          serviceName: { type: "string" },
          barberName: { type: "string", description: "si quiere a alguien concreto" },
          clientName: { type: "string", description: "obligatorio si el cliente aún no tiene ficha" },
        },
        required: ["serviceName"],
      },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        const service = await findService(c.db, args.serviceName);
        if (!service) return { error: "servicio no encontrado" };
        const who = await ensureClient(c, args.clientName);
        if ("error" in who) return who;
        const barber = await findBarber(c.db, args.barberName);
        const existing = await c.db.waitlist.findFirst({ where: { clientId: who.id, serviceId: service.id, status: "waiting" } });
        if (existing) return { ok: true, ya_estaba: true };
        await addToWaitlist(c.db, c.tenantId, { clientId: who.id, serviceId: service.id, barberId: barber?.id ?? null });
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "waitlist.added", entity: "waitlist", entityId: who.id, summary: `Lista de espera por WhatsApp (IA) · ${service.name}${barber ? ` con ${barber.name.split(" ")[0]}` : ""}` });
        return { ok: true, servicio: service.name, barbero: barber?.name.split(" ")[0] ?? "cualquiera" };
      },
    },
    {
      name: "pasar_con_humano",
      description: "Pausa el bot y deja la conversación en manos del equipo humano. Úsala si el cliente lo pide, está molesto, o no has podido resolver lo suyo. Después despídete avisando de que le atenderá una persona.",
      mutates: true,
      input_schema: { type: "object", properties: { motivo: { type: "string" } } },
      run: async (args, ctx) => {
        const c = ctx as BotToolCtx;
        await c.db.waConversation.updateMany({ where: { id: c.convId }, data: { botPaused: true } });
        await logAudit({ tenantId: c.tenantId, actor: c.actor, action: "bot.paused", entity: "conversation", entityId: c.convId, summary: `Paso a humano (IA)${args.motivo ? ` · ${String(args.motivo).slice(0, 80)}` : ""}` });
        return { ok: true, nota: "bot pausado; el equipo verá la conversación en el panel" };
      },
    },
  ];
}
