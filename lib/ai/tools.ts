// Ruby — herramientas del asistente IA, AISLADAS por tenant.
// Cada herramienta recibe en ctx el cliente Prisma ya scoped (ctx.db) y el tenantId.
import "server-only";
import type { TenantDb } from "../tenant-db";
import { availableSlots } from "../booking/slots";
import { recoverGapForBooking } from "../waitlist";
import { logAudit } from "../audit";
import { sendWa } from "../wa/send";
import { WEEKDAYS, fmtDateShort } from "../constants";

export interface ToolCtx {
  role: string;
  actor: string;
  tenantId: string;
  db: TenantDb;
}
export interface AiTool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  mutates?: boolean;
  run: (args: Record<string, unknown>, ctx: ToolCtx) => Promise<unknown>;
}

const e = (cents: number) => +(cents / 100).toFixed(2);
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const PAID = ["confirmed", "completed"];

function ranges() {
  const now = new Date();
  const today0 = new Date(now); today0.setHours(0, 0, 0, 0);
  const tomorrow0 = new Date(today0); tomorrow0.setDate(tomorrow0.getDate() + 1);
  const week0 = new Date(today0); week0.setDate(week0.getDate() - ((week0.getDay() + 6) % 7));
  const month0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const year0 = new Date(now.getFullYear(), 0, 1);
  return { now, today0, tomorrow0, week0, month0, year0 };
}
function periodRange(period: string) {
  const r = ranges();
  if (period === "week") return { start: r.week0, end: r.now, label: "esta semana" };
  if (period === "month") return { start: r.month0, end: r.now, label: "este mes" };
  if (period === "year") return { start: r.year0, end: r.now, label: "este año" };
  return { start: r.today0, end: r.tomorrow0, label: "hoy" };
}
async function findBarber(db: TenantDb, name?: string) {
  if (!name) return null;
  const n = name.toLowerCase();
  const barbers = await db.barber.findMany({ where: { active: true } });
  return barbers.find((b) => b.name.toLowerCase().includes(n) || n.includes(b.name.toLowerCase().split(" ")[0])) || null;
}
async function findService(db: TenantDb, name?: string) {
  if (!name) return null;
  const n = name.toLowerCase();
  const services = await db.service.findMany({ where: { active: true } });
  return services.find((s) => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase().split(" ")[0])) || null;
}
async function isSlotFree(db: TenantDb, barberId: string, start: Date, durationMin: number) {
  const end = new Date(start.getTime() + durationMin * 60000);
  const overlap = await db.booking.findFirst({ where: { barberId, status: { in: ["pending", "confirmed", "completed"] }, startAt: { lt: end }, endAt: { gt: start } } });
  return !overlap;
}

export const READ_TOOLS: AiTool[] = [
  {
    name: "get_overview",
    description: "Resumen del local AHORA: citas de hoy, pendientes, ingresos (hoy/semana/mes), ocupación, barberos, clientes, WhatsApp sin leer y lista de espera.",
    input_schema: { type: "object", properties: {}, required: [] },
    run: async (_a, { db }) => {
      const r = ranges();
      const [todays, week, month, barbers, clients, wa, waitlist] = await Promise.all([
        db.booking.findMany({ where: { startAt: { gte: r.today0, lt: r.tomorrow0 } }, include: { service: true } }),
        db.booking.findMany({ where: { startAt: { gte: r.week0 }, status: { in: PAID } }, select: { priceCents: true } }),
        db.booking.findMany({ where: { startAt: { gte: r.month0 }, status: { in: PAID } }, select: { priceCents: true } }),
        db.barber.count({ where: { active: true } }),
        db.client.count(),
        db.waConversation.aggregate({ _sum: { unread: true } }),
        db.waitlist.count({ where: { status: "waiting" } }),
      ]);
      const act = todays.filter((b) => b.status !== "cancelled");
      const cap = Math.max(barbers * 11 * 60, 1);
      return {
        hoy: { citas: act.length, pendientes_confirmar: todays.filter((b) => b.status === "pending").length, ingresos_previstos_eur: e(act.filter((b) => b.status !== "no_show").reduce((s, b) => s + b.priceCents, 0)), ocupacion_pct: Math.min(100, Math.round((act.reduce((s, b) => s + b.service.durationMin, 0) / cap) * 100)) },
        semana: { citas: week.length, ingresos_eur: e(week.reduce((s, b) => s + b.priceCents, 0)) },
        mes: { citas: month.length, ingresos_eur: e(month.reduce((s, b) => s + b.priceCents, 0)) },
        barberos_activos: barbers, clientes_total: clients, whatsapp_sin_leer: wa._sum.unread || 0, lista_espera: waitlist,
      };
    },
  },
  {
    name: "get_revenue",
    description: "Ingresos (citas confirmadas/completadas) de un periodo, con desglose por barbero y servicio. period: today|week|month|year.",
    input_schema: { type: "object", properties: { period: { type: "string", enum: ["today", "week", "month", "year"] } }, required: ["period"] },
    run: async (args, { db }) => {
      const { start, end, label } = periodRange(String(args.period || "month"));
      const rows = await db.booking.findMany({ where: { startAt: { gte: start, lt: end }, status: { in: PAID } }, include: { barber: true, service: true } });
      const total = rows.reduce((s, b) => s + b.priceCents, 0);
      const byB = new Map<string, number>(), byS = new Map<string, number>();
      for (const b of rows) { byB.set(b.barber.name, (byB.get(b.barber.name) || 0) + b.priceCents); byS.set(b.service.name, (byS.get(b.service.name) || 0) + b.priceCents); }
      return { periodo: label, ingresos_eur: e(total), citas: rows.length, ticket_medio_eur: rows.length ? e(Math.round(total / rows.length)) : 0, por_barbero: [...byB].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ barbero: k, eur: e(v) })), por_servicio: [...byS].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ servicio: k, eur: e(v) })) };
    },
  },
  {
    name: "get_agenda",
    description: "Citas de un día (YYYY-MM-DD), ordenadas por hora, opcionalmente por barbero.",
    input_schema: { type: "object", properties: { date: { type: "string" }, barberName: { type: "string" } }, required: ["date"] },
    run: async (args, { db }) => {
      const day = new Date(String(args.date) + "T00:00:00");
      if (isNaN(day.getTime())) return { error: "fecha inválida, usa YYYY-MM-DD" };
      const next = new Date(day); next.setDate(next.getDate() + 1);
      const barber = await findBarber(db, args.barberName as string | undefined);
      const rows = await db.booking.findMany({ where: { startAt: { gte: day, lt: next }, ...(barber ? { barberId: barber.id } : {}) }, include: { client: true, barber: true, service: true }, orderBy: { startAt: "asc" } });
      return { fecha: ymd(day), barbero: barber?.name || "todos", total_citas: rows.filter((b) => b.status !== "cancelled").length, citas: rows.map((b) => ({ hora: hhmm(b.startAt), cliente: b.client.name, servicio: b.service.name, barbero: b.barber.name.split(" ")[0], estado: b.status, eur: e(b.priceCents) })) };
    },
  },
  {
    name: "query_bookings",
    description: "Citas en un rango (from/to YYYY-MM-DD) con filtros opcionales de estado y barbero.",
    input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, status: { type: "string", enum: ["pending", "confirmed", "completed", "cancelled", "no_show"] }, barberName: { type: "string" } }, required: ["from", "to"] },
    run: async (args, { db }) => {
      const from = new Date(String(args.from) + "T00:00:00");
      const to = new Date(String(args.to) + "T00:00:00"); to.setDate(to.getDate() + 1);
      if (isNaN(from.getTime()) || isNaN(to.getTime())) return { error: "fechas inválidas" };
      const barber = await findBarber(db, args.barberName as string | undefined);
      const rows = await db.booking.findMany({ where: { startAt: { gte: from, lt: to }, ...(args.status ? { status: String(args.status) } : {}), ...(barber ? { barberId: barber.id } : {}) }, include: { client: true, barber: true, service: true }, orderBy: { startAt: "asc" }, take: 200 });
      return { total: rows.length, ingresos_eur: e(rows.filter((b) => PAID.includes(b.status)).reduce((s, b) => s + b.priceCents, 0)), ejemplos: rows.slice(0, 25).map((b) => ({ fecha: ymd(b.startAt), hora: hhmm(b.startAt), cliente: b.client.name, servicio: b.service.name, barbero: b.barber.name.split(" ")[0], estado: b.status, eur: e(b.priceCents) })) };
    },
  },
  {
    name: "get_barber_stats",
    description: "Estadísticas por barbero: hoy, próximos 7 días, citas e ingresos del mes, valoración, comisión.",
    input_schema: { type: "object", properties: { barberName: { type: "string" } }, required: [] },
    run: async (args, { db }) => {
      const r = ranges();
      const next7 = new Date(r.now); next7.setDate(next7.getDate() + 7);
      const only = await findBarber(db, args.barberName as string | undefined);
      const barbers = await db.barber.findMany({ where: { active: true, ...(only ? { id: only.id } : {}) }, orderBy: { sortOrder: "asc" } });
      const out = [];
      for (const b of barbers) {
        const [hoy, prox, mes] = await Promise.all([
          db.booking.count({ where: { barberId: b.id, startAt: { gte: r.today0, lt: r.tomorrow0 }, status: { not: "cancelled" } } }),
          db.booking.count({ where: { barberId: b.id, startAt: { gte: r.now, lt: next7 }, status: { in: ["pending", "confirmed"] } } }),
          db.booking.findMany({ where: { barberId: b.id, startAt: { gte: r.month0 }, status: { in: PAID } }, select: { priceCents: true } }),
        ]);
        out.push({ barbero: b.name, titulo: b.title, valoracion: b.rating, comision_pct: b.commission, citas_hoy: hoy, citas_proximos_7d: prox, citas_mes: mes.length, ingresos_mes_eur: e(mes.reduce((s, x) => s + x.priceCents, 0)) });
      }
      return { barberos: out };
    },
  },
  {
    name: "find_clients",
    description: "Busca/lista clientes. query por nombre/teléfono. sort: top_gasto|mas_visitas|mas_noshows|vip.",
    input_schema: { type: "object", properties: { query: { type: "string" }, sort: { type: "string", enum: ["top_gasto", "mas_visitas", "mas_noshows", "vip"] }, limit: { type: "number" } }, required: [] },
    run: async (args, { db }) => {
      const limit = Math.min(Number(args.limit) || 10, 25);
      const q = args.query as string | undefined;
      const where = q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : {};
      let orderBy: Record<string, "asc" | "desc"> = { totalSpentCents: "desc" };
      if (args.sort === "mas_visitas") orderBy = { visits: "desc" };
      else if (args.sort === "mas_noshows") orderBy = { noShows: "desc" };
      const rows = await db.client.findMany({ where: { ...where, ...(args.sort === "vip" ? { vip: true } : {}) }, include: { preferredBarber: true }, orderBy, take: limit });
      return { total_encontrados: rows.length, clientes: rows.map((c) => ({ nombre: c.name, telefono: c.phone, visitas: c.visits, gastado_eur: e(c.totalSpentCents), no_shows: c.noShows, puntos: c.points, vip: c.vip, bloqueado: c.blocked, barbero_habitual: c.preferredBarber?.name.split(" ")[0] || null })) };
    },
  },
  {
    name: "get_waitlist_and_recovery",
    description: "Lista de espera actual y huecos recuperados por Ruby este mes.",
    input_schema: { type: "object", properties: {}, required: [] },
    run: async (_a, { db }) => {
      const r = ranges();
      const [waiting, recovered] = await Promise.all([
        db.waitlist.findMany({ where: { status: { in: ["waiting", "offered"] } }, include: { client: true, barber: true, service: true } }),
        db.booking.count({ where: { fromWaitlist: true, startAt: { gte: r.month0 } } }),
      ]);
      return { en_espera: waiting.map((w) => ({ cliente: w.client.name, servicio: w.service.name, barbero_preferido: w.barber?.name.split(" ")[0] || "cualquiera", estado: w.status })), huecos_recuperados_este_mes: recovered };
    },
  },
];

export const CONVERSATION_TOOLS: AiTool[] = [
  {
    name: "list_conversations",
    description: "Conversaciones de WhatsApp recientes con último mensaje, sin leer y si el bot está pausado.",
    input_schema: { type: "object", properties: { limit: { type: "number" } }, required: [] },
    run: async (args, { db }) => {
      const limit = Math.min(Number(args.limit) || 15, 30);
      const convs = await db.waConversation.findMany({ include: { client: true, messages: { orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: { lastMessageAt: "desc" }, take: limit });
      return { conversaciones: convs.map((c) => ({ contacto: c.client?.name || c.phone, telefono: c.phone, sin_leer: c.unread, bot_pausado: c.botPaused, ultimo: c.messages[0] ? `${c.messages[0].direction === "out" ? "Ruby: " : ""}${c.messages[0].body.replace(/\*/g, "")}` : null, hora: hhmm(c.lastMessageAt) })) };
    },
  },
  {
    name: "get_conversation",
    description: "Hilo de mensajes de una conversación, por teléfono o nombre de cliente.",
    input_schema: { type: "object", properties: { phone: { type: "string" }, clientName: { type: "string" } }, required: [] },
    run: async (args, { db }) => {
      let phone = args.phone as string | undefined;
      if (!phone && args.clientName) { const c = await db.client.findFirst({ where: { name: { contains: String(args.clientName) } } }); phone = c?.phone; }
      if (!phone) return { error: "indica un teléfono o nombre de cliente" };
      const conv = await db.waConversation.findFirst({ where: { phone }, include: { client: true, messages: { orderBy: { createdAt: "asc" }, take: 50 } } });
      if (!conv) return { error: "no hay conversación con ese contacto" };
      return { contacto: conv.client?.name || conv.phone, bot_pausado: conv.botPaused, mensajes: conv.messages.map((m) => ({ de: m.direction === "out" ? "Ruby" : "cliente", texto: m.body.replace(/\*/g, ""), hora: hhmm(m.createdAt) })) };
    },
  },
];

export const ACTION_TOOLS: AiTool[] = [
  {
    name: "create_booking",
    description: "Agenda una cita NUEVA. Requiere servicio, día (YYYY-MM-DD) y hora (HH:MM); barbero opcional; cliente por teléfono (y nombre si es nuevo). Confirma con el usuario antes de llamar.",
    mutates: true,
    input_schema: { type: "object", properties: { serviceName: { type: "string" }, date: { type: "string" }, time: { type: "string" }, barberName: { type: "string" }, clientName: { type: "string" }, clientPhone: { type: "string" } }, required: ["serviceName", "date", "time"] },
    run: async (args, { db, tenantId, actor }) => {
      const service = await findService(db, args.serviceName as string);
      if (!service) { const all = await db.service.findMany({ where: { active: true }, select: { name: true } }); return { ok: false, error: "servicio no encontrado", servicios_disponibles: all.map((s) => s.name) }; }
      const start = new Date(`${args.date}T${args.time}:00`);
      if (isNaN(start.getTime())) return { ok: false, error: "fecha/hora inválida (YYYY-MM-DD y HH:MM)" };
      let barber = await findBarber(db, args.barberName as string | undefined);
      if (barber && !(await isSlotFree(db, barber.id, start, service.durationMin))) {
        const slots = await availableSlots(tenantId, barber.id, service.durationMin, start, 15);
        return { ok: false, error: `${barber.name.split(" ")[0]} no está libre a esa hora`, alternativas: slots.slice(0, 6).map((s) => s.label) };
      }
      if (!barber) {
        const cands = await db.barber.findMany({ where: { active: true, services: { some: { serviceId: service.id } } }, orderBy: { sortOrder: "asc" } });
        for (const c of cands) { if (await isSlotFree(db, c.id, start, service.durationMin)) { barber = c; break; } }
        if (!barber) return { ok: false, error: "ningún barbero libre a esa hora" };
      }
      let client = (args.clientPhone ? await db.client.findFirst({ where: { phone: String(args.clientPhone) } }) : null) || (args.clientName ? await db.client.findFirst({ where: { name: { contains: String(args.clientName) } } }) : null);
      if (!client) {
        if (!args.clientPhone || !args.clientName) return { ok: false, error: "cliente nuevo: necesito nombre Y teléfono" };
        client = await db.client.create({ data: { tenantId, name: String(args.clientName), phone: String(args.clientPhone) } });
      }
      const booking = await db.booking.create({ data: { tenantId, clientId: client.id, barberId: barber.id, serviceId: service.id, startAt: start, endAt: new Date(start.getTime() + service.durationMin * 60000), status: "confirmed", priceCents: service.priceCents, source: "dashboard", confirmedAt: new Date() } });
      await logAudit({ tenantId, actor, action: "booking.created", entity: "booking", entityId: booking.id, summary: `Asistente IA · ${client.name} · ${service.name} con ${barber.name.split(" ")[0]} · ${hhmm(start)}` });
      if (client.phone) await sendWa(tenantId, client.phone, `¡Cita confirmada! ✅ ${service.name} con ${barber.name.split(" ")[0]} el ${WEEKDAYS[start.getDay()]} ${fmtDateShort(start)} a las ${hhmm(start)}. 💈`, { clientId: client.id }).catch(() => {});
      return { ok: true, cita: { cliente: client.name, servicio: service.name, barbero: barber.name.split(" ")[0], dia: ymd(start), hora: hhmm(start), eur: e(service.priceCents) } };
    },
  },
  {
    name: "cancel_booking",
    description: "Cancela una cita próxima de un cliente y recupera el hueco. Identifica por teléfono o nombre, opcional el día. Confirma antes.",
    mutates: true,
    input_schema: { type: "object", properties: { clientPhone: { type: "string" }, clientName: { type: "string" }, date: { type: "string" } }, required: [] },
    run: async (args, { db, tenantId, actor }) => {
      const where: Record<string, unknown> = { startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } };
      if (args.clientPhone) where.client = { phone: String(args.clientPhone) };
      else if (args.clientName) where.client = { name: { contains: String(args.clientName) } };
      else return { ok: false, error: "indica el cliente (teléfono o nombre)" };
      if (args.date) { const d = new Date(String(args.date) + "T00:00:00"); const n = new Date(d); n.setDate(n.getDate() + 1); where.startAt = { gte: d, lt: n }; }
      const bookings = await db.booking.findMany({ where, include: { client: true, barber: true, service: true }, orderBy: { startAt: "asc" } });
      if (!bookings.length) return { ok: false, error: "no encuentro citas próximas de ese cliente" };
      if (bookings.length > 1 && !args.date) return { ok: false, error: "hay varias citas; especifica el día", citas: bookings.map((b) => ({ dia: ymd(b.startAt), hora: hhmm(b.startAt), servicio: b.service.name })) };
      const b = bookings[0];
      await db.booking.updateMany({ where: { id: b.id }, data: { status: "cancelled", cancelledAt: new Date() } });
      await logAudit({ tenantId, actor, action: "booking.cancelled", entity: "booking", entityId: b.id, summary: `Asistente IA · cancelada ${b.client.name} · ${hhmm(b.startAt)}` });
      const recovery = await recoverGapForBooking(tenantId, b.id).catch(() => null);
      return { ok: true, cancelada: { cliente: b.client.name, dia: ymd(b.startAt), hora: hhmm(b.startAt), servicio: b.service.name }, recuperacion: recovery ? `hueco ofrecido a ${recovery.client.name}${recovery.affinity ? " (su barbero habitual)" : ""}` : "nadie en lista de espera para ese hueco" };
    },
  },
  {
    name: "reschedule_booking",
    description: "Reprograma una cita próxima a nuevo día/hora (y opcional barbero). Si no está libre devuelve alternativas. Confirma antes.",
    mutates: true,
    input_schema: { type: "object", properties: { clientPhone: { type: "string" }, clientName: { type: "string" }, newDate: { type: "string" }, newTime: { type: "string" }, newBarberName: { type: "string" } }, required: ["newDate", "newTime"] },
    run: async (args, { db, tenantId, actor }) => {
      const where: Record<string, unknown> = { startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } };
      if (args.clientPhone) where.client = { phone: String(args.clientPhone) };
      else if (args.clientName) where.client = { name: { contains: String(args.clientName) } };
      else return { ok: false, error: "indica el cliente (teléfono o nombre)" };
      const b = await db.booking.findFirst({ where, include: { client: true, barber: true, service: true }, orderBy: { startAt: "asc" } });
      if (!b) return { ok: false, error: "no encuentro cita próxima de ese cliente" };
      const newStart = new Date(`${args.newDate}T${args.newTime}:00`);
      if (isNaN(newStart.getTime())) return { ok: false, error: "fecha/hora inválida" };
      const barber = (await findBarber(db, args.newBarberName as string | undefined)) || b.barber;
      if (!(await isSlotFree(db, barber.id, newStart, b.service.durationMin))) {
        const slots = await availableSlots(tenantId, barber.id, b.service.durationMin, newStart, 15);
        return { ok: false, error: "esa hora no está libre", alternativas: slots.slice(0, 6).map((s) => s.label) };
      }
      await db.booking.updateMany({ where: { id: b.id }, data: { startAt: newStart, endAt: new Date(newStart.getTime() + b.service.durationMin * 60000), barberId: barber.id, status: "confirmed" } });
      await logAudit({ tenantId, actor, action: "booking.rescheduled", entity: "booking", entityId: b.id, summary: `Asistente IA · ${b.client.name} → ${ymd(newStart)} ${hhmm(newStart)}` });
      if (b.client.phone) await sendWa(tenantId, b.client.phone, `Tu cita se ha movido ✅ ${b.service.name} con ${barber.name.split(" ")[0]} el ${WEEKDAYS[newStart.getDay()]} ${fmtDateShort(newStart)} a las ${hhmm(newStart)}. 💈`, { clientId: b.clientId }).catch(() => {});
      return { ok: true, reprogramada: { cliente: b.client.name, nuevo_dia: ymd(newStart), nueva_hora: hhmm(newStart), barbero: barber.name.split(" ")[0] } };
    },
  },
];

const ALL = [...READ_TOOLS, ...CONVERSATION_TOOLS, ...ACTION_TOOLS];

export function getTools(opts: { allowActions: boolean }): AiTool[] {
  return ALL.filter((t) => (t.mutates ? opts.allowActions : true));
}
