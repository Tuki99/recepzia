// Ruby — herramientas del asistente IA, AISLADAS por tenant.
// Cada herramienta recibe en ctx el cliente Prisma ya scoped (ctx.db) y el tenantId.
import "server-only";
import type { TenantDb } from "../tenant-db";
import { availableSlots } from "../booking/slots";
import { isSlotFree, createBookingSafe, rescheduleSafe } from "../booking/create";
import { recoverGapForBooking, settleWaitlistForBooking } from "../waitlist";
import { normalizePhone } from "../phone";
import { logAudit } from "../audit";
import { sendWa } from "../wa/send";
import { WEEKDAYS, fmtDateShort } from "../constants";
import { tenantEmoji } from "../tenant";

export interface ToolCtx {
  role: string;
  actor: string;
  tenantId: string;
  db: TenantDb;
  /** Alcance fijado por el servidor para el asistente de un profesional. */
  barberId?: string | null;
  /** Permisos efectivos del tenant. Nunca proceden del body del chat. */
  canSeeClientPhones?: boolean;
  canSeeRevenue?: boolean;
  canEditClients?: boolean;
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
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Elige UNO por nombre, por niveles: igual > empieza por > alguna palabra
 * igual > contiene (sin tildes ni mayúsculas). Si en el mejor nivel con
 * coincidencias hay varios, devuelve null (ambiguo) en vez de coger el primero:
 * antes «Barba» acababa en «Corte + Barba» por ir antes en la lista.
 */
export function pickByName<T extends { name: string }>(items: T[], name?: string): T | null {
  if (!name) return null;
  const n = fold(name);
  if (!n) return null;
  const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
  const tiers: ((x: T) => boolean)[] = [
    (x) => fold(x.name) === n,
    (x) => fold(x.name).startsWith(n),
    (x) => words(x.name).includes(n),
    (x) => fold(x.name).includes(n),
  ];
  for (const t of tiers) {
    const hits = items.filter(t);
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return null;
  }
  return null;
}
export async function findBarber(db: TenantDb, name?: string) {
  if (!name) return null;
  return pickByName(await db.barber.findMany({ where: { active: true } }), name);
}
export async function findService(db: TenantDb, name?: string, opts: { includeInactive?: boolean } = {}) {
  if (!name) return null;
  return pickByName(await db.service.findMany(opts.includeInactive ? {} : { where: { active: true } }), name);
}

/** Devuelve el profesional de la sesión o nada. El id nunca viene del modelo. */
async function ownBarber(ctx: ToolCtx) {
  if (!ctx.barberId) return null;
  return ctx.db.barber.findFirst({
    where: { id: ctx.barberId, active: true },
    select: { id: true, name: true },
  });
}

function requestedDay(value: unknown): { day: Date; date: string } | { error: string } {
  if (value == null || value === "") {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    return { day, date: ymd(day) };
  }
  const date = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "fecha inválida, usa YYYY-MM-DD" };
  // Mediodía evita que una conversión de zona salte al día anterior; el panel
  // trabaja hoy en Europe/Madrid y la disponibilidad aplica después la TZ real.
  const day = new Date(`${date}T12:00:00`);
  if (isNaN(day.getTime()) || ymd(day) !== date) return { error: "fecha inválida, usa YYYY-MM-DD" };
  day.setHours(0, 0, 0, 0);
  return { day, date };
}

function dayEnd(day: Date) {
  const next = new Date(day);
  next.setDate(next.getDate() + 1);
  return next;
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
      const where = q ? { OR: [{ name: { contains: q } }, { phone: { contains: normalizePhone(q) } }] } : {};
      let orderBy: Record<string, "asc" | "desc"> = { totalSpentCents: "desc" };
      if (args.sort === "mas_visitas") orderBy = { visits: "desc" };
      else if (args.sort === "mas_noshows") orderBy = { noShows: "desc" };
      const rows = await db.client.findMany({ where: { ...where, ...(args.sort === "vip" ? { vip: true } : {}) }, include: { preferredBarber: true }, orderBy, take: limit });
      return { total_encontrados: rows.length, clientes: rows.map((c) => ({ nombre: c.name, telefono: c.phone, visitas: c.visits, gastado_eur: e(c.totalSpentCents), no_shows: c.noShows, puntos: c.points, vip: c.vip, bloqueado: c.blocked, barbero_habitual: c.preferredBarber?.name.split(" ")[0] || null })) };
    },
  },
  {
    name: "get_waitlist_and_recovery",
    description: "Lista de espera actual y huecos recuperados por el asistente este mes.",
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

// ── Herramientas del PROFESIONAL ───────────────────────────────────────────
// Nunca reutilizan READ_TOOLS: aquellas consultas están pensadas para dirección
// y podrían enseñar la agenda, facturación o clientes de otros profesionales.
// El barbero se toma exclusivamente de ToolCtx, construido en servidor.
export const BARBER_READ_TOOLS: AiTool[] = [
  {
    name: "get_my_day",
    description: "Tu agenda de un día (por defecto hoy): horas, cliente, servicio y estado. Solo tus citas.",
    input_schema: { type: "object", properties: { date: { type: "string", description: "YYYY-MM-DD; opcional, por defecto hoy" } } },
    run: async (args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const parsed = requestedDay(args.date);
      if ("error" in parsed) return parsed;
      const end = dayEnd(parsed.day);
      const rows = await ctx.db.booking.findMany({
        where: { barberId: barber.id, startAt: { gte: parsed.day, lt: end } },
        select: {
          startAt: true,
          status: true,
          client: { select: { name: true, phone: true } },
          service: { select: { name: true } },
        },
        orderBy: { startAt: "asc" },
      });
      const active = rows.filter((b) => b.status !== "cancelled");
      return {
        fecha: parsed.date,
        barbero: barber.name,
        total_citas: active.length,
        pendientes_confirmar: rows.filter((b) => b.status === "pending").length,
        citas: rows.map((b) => ({
          hora: hhmm(b.startAt),
          cliente: b.client.name,
          ...(ctx.canSeeClientPhones ? { telefono: b.client.phone } : {}),
          servicio: b.service.name,
          estado: b.status,
        })),
      };
    },
  },
  {
    name: "get_my_next_client",
    description: "Tu siguiente cita activa desde ahora. Solo devuelve datos de tu propio cliente y cita.",
    input_schema: { type: "object", properties: {} },
    run: async (_args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const booking = await ctx.db.booking.findFirst({
        where: { barberId: barber.id, startAt: { gte: new Date() }, status: { in: ["pending", "confirmed"] } },
        select: {
          startAt: true,
          status: true,
          client: { select: { name: true, phone: true } },
          service: { select: { name: true } },
        },
        orderBy: { startAt: "asc" },
      });
      if (!booking) return { barbero: barber.name, proxima_cita: null, nota: "No tienes más citas activas en agenda." };
      return {
        barbero: barber.name,
        proxima_cita: {
          fecha: ymd(booking.startAt),
          hora: hhmm(booking.startAt),
          cliente: booking.client.name,
          ...(ctx.canSeeClientPhones ? { telefono: booking.client.phone } : {}),
          servicio: booking.service.name,
          estado: booking.status,
        },
      };
    },
  },
  {
    name: "get_my_free_slots",
    description: "Tus huecos libres reales para un servicio que tú realizas en una fecha concreta. No consulta la agenda de otros profesionales.",
    input_schema: {
      type: "object",
      properties: { serviceName: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" } },
      required: ["serviceName", "date"],
    },
    run: async (args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const parsed = requestedDay(args.date);
      if ("error" in parsed) return parsed;
      const service = await ctx.db.service.findFirst({
        where: {
          active: true,
          name: { contains: String(args.serviceName || "") },
          barbers: { some: { barberId: barber.id } },
        },
        orderBy: { sortOrder: "asc" },
      });
      if (!service) return { error: "no encuentro ese servicio entre los que realizas" };
      const slots = await availableSlots(ctx.tenantId, barber.id, service.durationMin, parsed.day, 15);
      return { fecha: parsed.date, servicio: service.name, duracion_min: service.durationMin, huecos: slots.slice(0, 24).map((s) => s.label) };
    },
  },
  {
    name: "get_my_services",
    description: "Servicios activos que realizas, con duración y precio de carta.",
    input_schema: { type: "object", properties: {} },
    run: async (_args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const services = await ctx.db.service.findMany({
        where: { active: true, barbers: { some: { barberId: barber.id } } },
        orderBy: { sortOrder: "asc" },
      });
      return { barbero: barber.name, servicios: services.map((s) => ({ nombre: s.name, duracion_min: s.durationMin, precio_carta_eur: e(s.priceCents) })) };
    },
  },
  {
    name: "get_my_schedule",
    description: "Tu horario semanal y tus próximas excepciones; también avisa de cierres generales del local que te afectan.",
    input_schema: { type: "object", properties: {} },
    run: async (_args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const [schedule, ownExceptions, shopClosures] = await Promise.all([
        ctx.db.schedule.findMany({ where: { barberId: barber.id }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] }),
        ctx.db.scheduleException.findMany({ where: { barberId: barber.id, date: { gte: new Date() } }, orderBy: { date: "asc" }, take: 12 }),
        ctx.db.scheduleException.findMany({ where: { barberId: null, date: { gte: new Date() } }, orderBy: { date: "asc" }, take: 12 }),
      ]);
      const minToTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      return {
        barbero: barber.name,
        horario: schedule.map((s) => ({ dia: WEEKDAYS[s.weekday], de: minToTime(s.startMin), a: minToTime(s.endMin) })),
        excepciones_propias: ownExceptions.map((x) => ({ fecha: ymd(x.date), nota: x.note || x.type })),
        cierres_del_local: shopClosures.map((x) => ({ fecha: ymd(x.date), nota: x.note || x.type })),
      };
    },
  },
  {
    name: "get_my_activity",
    description: "Actividad propia por periodo: hoy|week|month|year. Devuelve citas y estados; ingresos solo si el dueño te ha dado ese permiso.",
    input_schema: { type: "object", properties: { period: { type: "string", enum: ["today", "week", "month", "year"] } } },
    run: async (args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const { start, end, label } = periodRange(String(args.period || "week"));
      const rows = await ctx.db.booking.findMany({
        where: { barberId: barber.id, startAt: { gte: start, lt: end } },
        select: { status: true, priceCents: true },
      });
      const result: Record<string, unknown> = {
        barbero: barber.name,
        periodo: label,
        citas: rows.filter((b) => b.status !== "cancelled").length,
        confirmadas: rows.filter((b) => b.status === "confirmed").length,
        completadas: rows.filter((b) => b.status === "completed").length,
        pendientes: rows.filter((b) => b.status === "pending").length,
        no_shows: rows.filter((b) => b.status === "no_show").length,
        canceladas: rows.filter((b) => b.status === "cancelled").length,
      };
      if (ctx.canSeeRevenue) result.ingresos_eur = e(rows.filter((b) => PAID.includes(b.status)).reduce((sum, b) => sum + b.priceCents, 0));
      return result;
    },
  },
  {
    name: "find_my_clients",
    description: "Busca por nombre únicamente entre clientes que tienen o han tenido una cita contigo. No acepta teléfonos, IDs ni devuelve datos privados.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    run: async (args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const query = String(args.query || "").trim();
      if (query.length < 2) return { error: "escribe al menos dos letras del nombre" };
      const bookings = await ctx.db.booking.findMany({
        where: { barberId: barber.id, client: { name: { contains: query } } },
        select: { clientId: true, startAt: true, client: { select: { name: true, phone: true } } },
        orderBy: { startAt: "desc" },
        take: 100,
      });
      const unique = new Map<string, { nombre: string; telefono?: string }>();
      for (const booking of bookings) {
        if (!unique.has(booking.clientId)) unique.set(booking.clientId, {
          nombre: booking.client.name,
          ...(ctx.canSeeClientPhones ? { telefono: booking.client.phone } : {}),
        });
      }
      return { total_encontrados: unique.size, clientes: [...unique.values()].slice(0, 12) };
    },
  },
  {
    name: "get_my_client_context",
    description: "Contexto operativo de un cliente por nombre, limitado a las citas que tiene contigo. No devuelve notas privadas, email, puntos ni historial con otros profesionales.",
    input_schema: { type: "object", properties: { clientName: { type: "string" } }, required: ["clientName"] },
    run: async (args, ctx) => {
      const barber = await ownBarber(ctx);
      if (!barber) return { error: "no hay un perfil de profesional activo vinculado a esta sesión" };
      const clientName = String(args.clientName || "").trim();
      if (clientName.length < 2) return { error: "escribe al menos dos letras del nombre" };
      const rows = await ctx.db.booking.findMany({
        where: { barberId: barber.id, client: { name: { contains: clientName } } },
        select: {
          clientId: true,
          startAt: true,
          status: true,
          client: { select: { name: true, phone: true } },
          service: { select: { name: true } },
        },
        orderBy: { startAt: "desc" },
        take: 80,
      });
      const matchingClients = new Map<string, { name: string; phone: string }>();
      for (const row of rows) matchingClients.set(row.clientId, { name: row.client.name, phone: row.client.phone });
      if (!matchingClients.size) return { error: "no encuentro a ese cliente entre tus citas" };
      if (matchingClients.size > 1) {
        return { error: "hay varios clientes con ese nombre: pide el nombre completo", candidatos: [...matchingClients.values()].map((c) => ({ nombre: c.name })) };
      }
      const [clientId, client] = [...matchingClients.entries()][0];
      const ownBookings = rows.filter((row) => row.clientId === clientId);
      const upcoming = ownBookings.filter((row) => row.startAt >= new Date() && ["pending", "confirmed"].includes(row.status)).sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0];
      const completed = ownBookings.filter((row) => row.status === "completed");
      return {
        cliente: client.name,
        ...(ctx.canSeeClientPhones ? { telefono: client.phone } : {}),
        citas_contigo: ownBookings.length,
        servicios_contigo: [...new Set(completed.map((row) => row.service.name))],
        ultima_cita_contigo: ownBookings[0] ? { fecha: ymd(ownBookings[0].startAt), servicio: ownBookings[0].service.name, estado: ownBookings[0].status } : null,
        proxima_cita_contigo: upcoming ? { fecha: ymd(upcoming.startAt), hora: hhmm(upcoming.startAt), servicio: upcoming.service.name, estado: upcoming.status } : null,
      };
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
      return { conversaciones: convs.map((c) => ({ contacto: c.client?.name || c.phone, telefono: c.phone, sin_leer: c.unread, bot_pausado: c.botPaused, ultimo: c.messages[0] ? `${c.messages[0].direction === "out" ? "asistente: " : ""}${c.messages[0].body.replace(/\*/g, "")}` : null, hora: hhmm(c.lastMessageAt) })) };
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
      return { contacto: conv.client?.name || conv.phone, bot_pausado: conv.botPaused, mensajes: conv.messages.map((m) => ({ de: m.direction === "out" ? "asistente" : "cliente", texto: m.body.replace(/\*/g, ""), hora: hhmm(m.createdAt) })) };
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
      // NOTA TZ: parsea la hora en la TZ del proceso (= Europe/Madrid en Docker).
      // Correcto mientras solo haya tenants Madrid (ver SUPPORTED_TIMEZONES).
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
      const argPhone = args.clientPhone ? normalizePhone(String(args.clientPhone)) : undefined;
      let client = (argPhone ? await db.client.findFirst({ where: { phone: argPhone } }) : null) || (args.clientName ? await db.client.findFirst({ where: { name: { contains: String(args.clientName) } } }) : null);
      if (!client) {
        if (!argPhone || !args.clientName) return { ok: false, error: "cliente nuevo: necesito nombre Y teléfono" };
        client = await db.client.create({ data: { tenantId, name: String(args.clientName), phone: argPhone } });
      }
      const res = await createBookingSafe(db, { tenantId, clientId: client.id, barberId: barber.id, serviceId: service.id, startAt: start, durationMin: service.durationMin, priceCents: service.priceCents, source: "dashboard" });
      if (!res.ok) return { ok: false, error: "esa hora acaba de ocuparse; prueba con otra" };
      const booking = res.booking;
      await settleWaitlistForBooking(db, client.id, service.id).catch(() => null); // su espera de este servicio queda satisfecha
      await logAudit({ tenantId, actor, action: "booking.created", entity: "booking", entityId: booking.id, summary: `Asistente IA · ${client.name} · ${service.name} con ${barber.name.split(" ")[0]} · ${hhmm(start)}` });
      if (client.phone) await sendWa(tenantId, client.phone, `¡Cita confirmada! ✅ ${service.name} con ${barber.name.split(" ")[0]} el ${WEEKDAYS[start.getDay()]} ${fmtDateShort(start)} a las ${hhmm(start)}. ${await tenantEmoji(tenantId)}`, { clientId: client.id }).catch(() => {});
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
      if (args.clientPhone) where.client = { phone: normalizePhone(String(args.clientPhone)) };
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
      if (args.clientPhone) where.client = { phone: normalizePhone(String(args.clientPhone)) };
      else if (args.clientName) where.client = { name: { contains: String(args.clientName) } };
      else return { ok: false, error: "indica el cliente (teléfono o nombre)" };
      const b = await db.booking.findFirst({ where, include: { client: true, barber: true, service: true }, orderBy: { startAt: "asc" } });
      if (!b) return { ok: false, error: "no encuentro cita próxima de ese cliente" };
      const newStart = new Date(`${args.newDate}T${args.newTime}:00`);
      if (isNaN(newStart.getTime())) return { ok: false, error: "fecha/hora inválida" };
      const barber = (await findBarber(db, args.newBarberName as string | undefined)) || b.barber;
      const rr = await rescheduleSafe(db, { bookingId: b.id, barberId: barber.id, newStart, durationMin: b.service.durationMin });
      if (!rr.ok) {
        const slots = await availableSlots(tenantId, barber.id, b.service.durationMin, newStart, 15);
        return { ok: false, error: "esa hora no está libre", alternativas: slots.slice(0, 6).map((s) => s.label) };
      }
      await logAudit({ tenantId, actor, action: "booking.rescheduled", entity: "booking", entityId: b.id, summary: `Asistente IA · ${b.client.name} → ${ymd(newStart)} ${hhmm(newStart)}` });
      if (b.client.phone) await sendWa(tenantId, b.client.phone, `Tu cita se ha movido ✅ ${b.service.name} con ${barber.name.split(" ")[0]} el ${WEEKDAYS[newStart.getDay()]} ${fmtDateShort(newStart)} a las ${hhmm(newStart)}. ${await tenantEmoji(tenantId)}`, { clientId: b.clientId }).catch(() => {});
      return { ok: true, reprogramada: { cliente: b.client.name, nuevo_dia: ymd(newStart), nueva_hora: hhmm(newStart), barbero: barber.name.split(" ")[0] } };
    },
  },
];


// ── Herramientas de DIRECCIÓN (asistente del owner: lectura/escritura total) ──

type NotFound = { error: string; candidatos?: { nombre: string; telefono: string }[] };

/** Resuelve UN cliente por teléfono o nombre; con ambigüedad devuelve candidatos. */
export async function findClientStrict(db: TenantDb, args: Record<string, unknown>) {
  if (args.clientPhone) {
    const c = await db.client.findFirst({ where: { phone: normalizePhone(String(args.clientPhone)) } });
    return c ? { client: c } : ({ error: "ningún cliente con ese teléfono" } as NotFound);
  }
  if (args.clientName) {
    const list = await db.client.findMany({ where: { name: { contains: String(args.clientName) } }, take: 6 });
    if (!list.length) return { error: "ningún cliente con ese nombre" } as NotFound;
    if (list.length > 1)
      return { error: "hay varios clientes con ese nombre: pregunta cuál", candidatos: list.map((c) => ({ nombre: c.name, telefono: c.phone })) } as NotFound;
    return { client: list[0] };
  }
  return { error: "indica clientPhone o clientName" } as NotFound;
}

const CLIENT_ID_PROPS = {
  clientPhone: { type: "string", description: "teléfono del cliente (preferido)" },
  clientName: { type: "string", description: "nombre del cliente (si no hay teléfono)" },
};

export const MANAGEMENT_TOOLS: AiTool[] = [
  {
    name: "list_services",
    description: "Catálogo completo de servicios con precio, duración y si están activos.",
    input_schema: { type: "object", properties: {} },
    run: async (_a, { db }) => {
      const list = await db.service.findMany({ orderBy: { sortOrder: "asc" } });
      return { servicios: list.map((s) => ({ nombre: s.name, duracion_min: s.durationMin, precio_eur: e(s.priceCents), activo: s.active })) };
    },
  },
  {
    name: "get_schedules",
    description: "Horario semanal de cada barbero (franjas por día) y sus excepciones futuras (vacaciones/cierres).",
    input_schema: { type: "object", properties: { barberName: { type: "string" } } },
    run: async (a, { db }) => {
      const only = await findBarber(db, a.barberName as string | undefined);
      const barbers = await db.barber.findMany({ where: { active: true, ...(only ? { id: only.id } : {}) }, orderBy: { sortOrder: "asc" } });
      const min2h = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const out = [];
      for (const b of barbers) {
        const sched = await db.schedule.findMany({ where: { barberId: b.id }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] });
        const ex = await db.scheduleException.findMany({ where: { barberId: b.id, date: { gte: new Date() } }, orderBy: { date: "asc" }, take: 10 });
        out.push({
          barbero: b.name,
          horario: sched.map((s) => ({ dia: WEEKDAYS[s.weekday], de: min2h(s.startMin), a: min2h(s.endMin) })),
          excepciones: ex.map((x) => ({ fecha: ymd(x.date), nota: x.note || x.type, id: x.id })),
        });
      }
      const localEx = await db.scheduleException.findMany({ where: { barberId: null, date: { gte: new Date() } }, orderBy: { date: "asc" }, take: 10 });
      return { barberos: out, cierres_del_local: localEx.map((x) => ({ fecha: ymd(x.date), nota: x.note || x.type, id: x.id })) };
    },
  },
  {
    name: "get_free_slots",
    description: "Huecos LIBRES reales de un día para un servicio (opcional: un barbero concreto). Única fuente de verdad de disponibilidad.",
    input_schema: { type: "object", properties: { serviceName: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" }, barberName: { type: "string" } }, required: ["serviceName", "date"] },
    run: async (a, { db, tenantId }) => {
      const service = await findService(db, a.serviceName as string);
      if (!service) return { error: "servicio no encontrado" };
      const only = await findBarber(db, a.barberName as string | undefined);
      const barbers = await db.barber.findMany({ where: { active: true, services: { some: { serviceId: service.id } }, ...(only ? { id: only.id } : {}) } });
      const day = new Date(`${a.date}T12:00:00`);
      if (isNaN(day.getTime())) return { error: "fecha inválida" };
      const out = [];
      for (const b of barbers) {
        const slots = await availableSlots(tenantId, b.id, service.durationMin, day, 15);
        out.push({ barbero: b.name.split(" ")[0], huecos: slots.map((s) => s.label) });
      }
      return { fecha: a.date, servicio: service.name, disponibilidad: out };
    },
  },
  {
    name: "get_loyalty_overview",
    description: "Programa de fidelidad por sellos: configuración actual y clientes más cerca del premio.",
    input_schema: { type: "object", properties: {} },
    run: async (_a, { db, tenantId }) => {
      const { prisma } = await import("../db");
      const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { loyaltyEnabled: true, loyaltyTarget: true, loyaltyReward: true } });
      if (!t) return { error: "tenant no encontrado" };
      const { loyaltyConfig, stamps, nextVisitIsReward } = await import("../loyalty");
      const cfg = loyaltyConfig(t);
      if (!cfg.enabled) return { programa: "desactivado", nota: "se activa en Ajustes o con update_loyalty_settings" };
      const clients = await db.client.findMany({ where: { blocked: false }, orderBy: { visits: "desc" }, take: 100 });
      const ranked = clients
        .map((c) => ({ nombre: c.name, telefono: c.phone, visitas: c.visits, sellos: stamps(c.visits, cfg.target), premio_en_proxima: nextVisitIsReward(c.visits, cfg.target) }))
        .sort((x, y) => y.sellos - x.sellos)
        .slice(0, 15);
      return { programa: "activo", objetivo_visitas: cfg.target, premio: cfg.reward, clientes_top: ranked };
    },
  },
  {
    name: "update_client",
    description: "Edita la ficha de un cliente: nombre, teléfono, email, notas, cumpleaños (YYYY-MM-DD) o su profesional habitual. Solo cambia los campos que indiques.",
    mutates: true,
    input_schema: {
      type: "object",
      properties: { ...CLIENT_ID_PROPS, newName: { type: "string" }, newPhone: { type: "string" }, email: { type: "string" }, notes: { type: "string" }, birthday: { type: "string" }, preferredBarberName: { type: "string" } },
    },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const full = await db.client.findFirst({ where: { id: found.client.id } });
      if (!full) return { error: "cliente no encontrado" };
      let preferredBarberId: string | null | undefined = undefined;
      if (a.preferredBarberName !== undefined) {
        const b = await findBarber(db, String(a.preferredBarberName));
        if (String(a.preferredBarberName).trim() && !b) return { error: "profesional no encontrado" };
        preferredBarberId = b?.id ?? null;
      }
      const { updateClientCore } = await import("../clients");
      const res = await updateClientCore(db, tenantId, full.id, {
        name: a.newName !== undefined ? String(a.newName) : full.name,
        phone: a.newPhone !== undefined ? String(a.newPhone) : full.phone,
        email: a.email !== undefined ? String(a.email) : (full.email ?? ""),
        notes: a.notes !== undefined ? String(a.notes) : full.notes,
        birthday: a.birthday !== undefined ? String(a.birthday) : (full.birthday ? ymd(full.birthday) : null),
        preferredBarberId: preferredBarberId !== undefined ? preferredBarberId : full.preferredBarberId,
      });
      if (!res.ok) return res;
      await logAudit({ tenantId, actor, action: "client.updated", entity: "client", entityId: full.id, summary: `Asistente IA · ficha de ${full.name}` });
      return { ok: true, cliente: a.newName !== undefined ? String(a.newName) : full.name };
    },
  },
  {
    name: "set_client_vip",
    description: "Marca o desmarca a un cliente como VIP.",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, vip: { type: "boolean" } }, required: ["vip"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      await db.client.updateMany({ where: { id: found.client.id }, data: { vip: Boolean(a.vip) } });
      await logAudit({ tenantId, actor, action: "client.vip", entity: "client", entityId: found.client.id, summary: `Asistente IA · ${found.client.name} VIP=${Boolean(a.vip)}` });
      return { ok: true, cliente: found.client.name, vip: Boolean(a.vip) };
    },
  },
  {
    name: "set_client_block",
    description: "Bloquea o desbloquea a un cliente (bloqueado no puede reservar). Acción sensible: confirma antes con el dueño.",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, blocked: { type: "boolean" } }, required: ["blocked"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      await db.client.updateMany({ where: { id: found.client.id }, data: { blocked: Boolean(a.blocked) } });
      await logAudit({ tenantId, actor, action: "client.block", entity: "client", entityId: found.client.id, summary: `Asistente IA · ${found.client.name} bloqueado=${Boolean(a.blocked)}` });
      return { ok: true, cliente: found.client.name, bloqueado: Boolean(a.blocked) };
    },
  },
  {
    name: "create_service",
    description: "Crea un servicio nuevo del catálogo. Confirma antes con el dueño.",
    mutates: true,
    input_schema: { type: "object", properties: { name: { type: "string" }, durationMin: { type: "number" }, priceEur: { type: "number" } }, required: ["name", "durationMin", "priceEur"] },
    run: async (a, { db, tenantId, actor }) => {
      const name = String(a.name).trim().slice(0, 60);
      if (!name) return { error: "nombre vacío" };
      const dur = Math.max(5, Math.min(240, Math.trunc(Number(a.durationMin))));
      const cents = Math.max(0, Math.round(Number(a.priceEur) * 100));
      const s = await db.service.create({ data: { tenantId, name, durationMin: dur, priceCents: cents } });
      await logAudit({ tenantId, actor, action: "service.created", entity: "service", entityId: s.id, summary: `Asistente IA · ${name} · ${dur}min · ${e(cents)}€` });
      return { ok: true, servicio: name, duracion_min: dur, precio_eur: e(cents) };
    },
  },
  {
    name: "update_service",
    description: "Edita un servicio: precio, duración, nombre o activarlo/desactivarlo. Cambiar precios es sensible: confirma antes con el dueño.",
    mutates: true,
    input_schema: { type: "object", properties: { serviceName: { type: "string" }, newPriceEur: { type: "number" }, newDurationMin: { type: "number" }, newName: { type: "string" }, active: { type: "boolean" } }, required: ["serviceName"] },
    run: async (a, { db, tenantId, actor }) => {
      const s = await findService(db, String(a.serviceName), { includeInactive: true });
      if (!s) { const all = await db.service.findMany({ select: { name: true } }); return { error: "no sé a qué servicio te refieres (no existe o hay varios parecidos)", servicios: all.map((x) => x.name) }; }
      const data: Record<string, unknown> = {};
      if (a.newPriceEur !== undefined) data.priceCents = Math.max(0, Math.round(Number(a.newPriceEur) * 100));
      if (a.newDurationMin !== undefined) data.durationMin = Math.max(5, Math.min(240, Math.trunc(Number(a.newDurationMin))));
      if (a.newName !== undefined) data.name = String(a.newName).trim().slice(0, 60);
      if (a.active !== undefined) data.active = Boolean(a.active);
      if (!Object.keys(data).length) return { error: "no hay cambios que aplicar" };
      await db.service.updateMany({ where: { id: s.id }, data });
      await logAudit({ tenantId, actor, action: "service.updated", entity: "service", entityId: s.id, summary: `Asistente IA · ${s.name}` });
      const after = await db.service.findFirst({ where: { id: s.id } });
      return { ok: true, servicio: after?.name, precio_eur: after ? e(after.priceCents) : undefined, duracion_min: after?.durationMin, activo: after?.active };
    },
  },
  {
    name: "set_barber_schedule",
    description: "Reemplaza el horario SEMANAL completo de un barbero. week = [{weekday: 0-6 (0=domingo), ranges: [{startMin, endMin}] }]. Minutos desde medianoche (600=10:00). Sensible: confirma antes.",
    mutates: true,
    input_schema: { type: "object", properties: { barberName: { type: "string" }, week: { type: "array", items: { type: "object" } } }, required: ["barberName", "week"] },
    run: async (a, { db, tenantId, actor }) => {
      const b = await findBarber(db, String(a.barberName));
      if (!b) return { error: "barbero no encontrado" };
      const { setBarberScheduleCore } = await import("../staff");
      const res = await setBarberScheduleCore(db, tenantId, b.id, a.week);
      if (!res.ok) return res;
      await logAudit({ tenantId, actor, action: "staff.schedule", entity: "barber", entityId: b.id, summary: `Asistente IA · horario de ${b.name}` });
      return { ok: true, barbero: b.name };
    },
  },
  {
    name: "add_schedule_exception",
    description: "Añade un día libre / vacaciones / cierre: de un barbero concreto o del local entero (sin barberName). Sensible: confirma antes.",
    mutates: true,
    input_schema: { type: "object", properties: { barberName: { type: "string", description: "omitir para cerrar el local entero" }, date: { type: "string", description: "YYYY-MM-DD" }, note: { type: "string" } }, required: ["date"] },
    run: async (a, { db, tenantId, actor }) => {
      let barberId: string | null = null;
      if (a.barberName) {
        const b = await findBarber(db, String(a.barberName));
        if (!b) return { error: "barbero no encontrado" };
        barberId = b.id;
      }
      const { upsertScheduleExceptionCore } = await import("../staff");
      const res = await upsertScheduleExceptionCore(db, tenantId, barberId, { date: String(a.date), type: "off", note: a.note ? String(a.note) : "" });
      if (!res.ok) return res;
      await logAudit({ tenantId, actor, action: "staff.exception", entity: "scheduleException", entityId: res.id, summary: `Asistente IA · cierre ${a.date}${a.barberName ? ` · ${a.barberName}` : " · local"}` });
      return { ok: true, fecha: a.date, alcance: a.barberName || "local entero" };
    },
  },
  {
    name: "remove_schedule_exception",
    description: "Quita un día libre/cierre existente por fecha o por id (los ids salen en get_schedules).",
    mutates: true,
    input_schema: { type: "object", properties: { date: { type: "string" }, barberName: { type: "string" }, id: { type: "string" } } },
    run: async (a, { db, tenantId, actor }) => {
      const { removeScheduleExceptionCore } = await import("../staff");
      if (a.id) {
        await removeScheduleExceptionCore(db, String(a.id));
        return { ok: true };
      }
      if (!a.date) return { error: "indica date o id" };
      let barberId: string | null = null;
      if (a.barberName) {
        const b = await findBarber(db, String(a.barberName));
        if (!b) return { error: "barbero no encontrado" };
        barberId = b.id;
      }
      const day = new Date(`${a.date}T00:00:00`);
      const next = new Date(day.getTime() + 86400000);
      const ex = await db.scheduleException.findFirst({ where: { barberId, date: { gte: day, lt: next } } });
      if (!ex) return { error: "no hay ningún cierre ese día con ese alcance" };
      await removeScheduleExceptionCore(db, ex.id);
      await logAudit({ tenantId, actor, action: "staff.exception.removed", entity: "scheduleException", entityId: ex.id, summary: `Asistente IA · quitado cierre ${a.date}` });
      return { ok: true, fecha: a.date };
    },
  },
  {
    name: "update_loyalty_settings",
    description: "Configura el programa de fidelidad por sellos: activar/desactivar, visitas objetivo (2-50) y texto del premio. Confirma antes con el dueño.",
    mutates: true,
    input_schema: { type: "object", properties: { enabled: { type: "boolean" }, target: { type: "number" }, reward: { type: "string" } } },
    run: async (a, { tenantId, actor }) => {
      const { prisma } = await import("../db");
      const data: Record<string, unknown> = {};
      if (a.enabled !== undefined) data.loyaltyEnabled = Boolean(a.enabled);
      if (a.target !== undefined) data.loyaltyTarget = Math.max(2, Math.min(50, Math.trunc(Number(a.target)) || 10));
      if (a.reward !== undefined) data.loyaltyReward = String(a.reward).trim().slice(0, 120);
      if (!Object.keys(data).length) return { error: "no hay cambios" };
      await prisma.tenant.update({ where: { id: tenantId }, data });
      await logAudit({ tenantId, actor, action: "settings.loyalty", entity: "tenant", entityId: tenantId, summary: "Asistente IA · fidelidad actualizada" });
      const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { loyaltyEnabled: true, loyaltyTarget: true, loyaltyReward: true } });
      return { ok: true, programa: t?.loyaltyEnabled ? "activo" : "desactivado", objetivo: t?.loyaltyTarget, premio: t?.loyaltyReward };
    },
  },
  {
    name: "add_to_waitlist",
    description: "Apunta a un cliente a la lista de espera de un servicio (opcional: barbero concreto).",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, serviceName: { type: "string" }, barberName: { type: "string" } }, required: ["serviceName"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const service = await findService(db, String(a.serviceName));
      if (!service) return { error: "servicio no encontrado" };
      const barber = await findBarber(db, a.barberName as string | undefined);
      const { addToWaitlist } = await import("../waitlist");
      await addToWaitlist(db, tenantId, { clientId: found.client.id, serviceId: service.id, barberId: barber?.id ?? null });
      await logAudit({ tenantId, actor, action: "waitlist.added", entity: "waitlist", entityId: found.client.id, summary: `Asistente IA · ${found.client.name} → espera ${service.name}` });
      return { ok: true, cliente: found.client.name, servicio: service.name, barbero: barber?.name ?? "cualquiera" };
    },
  },
  {
    name: "remove_from_waitlist",
    description: "Saca a un cliente de la lista de espera (sus entradas en estado 'waiting'). Confirma antes.",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS } },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const res = await db.waitlist.deleteMany({ where: { clientId: found.client.id, status: "waiting" } });
      await logAudit({ tenantId, actor, action: "waitlist.removed", entity: "waitlist", entityId: found.client.id, summary: `Asistente IA · ${found.client.name} fuera de la lista` });
      return { ok: true, cliente: found.client.name, entradas_borradas: res.count };
    },
  },
  {
    name: "set_booking_status",
    description: "Cambia el estado de una cita del cliente: confirmed (confirmar), completed (completada — suma visita y sellos), no_show (no vino) o cancelled (cancela y recupera el hueco; sensible, confirma antes).",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, date: { type: "string", description: "YYYY-MM-DD de la cita (si tiene varias)" }, status: { type: "string", enum: ["confirmed", "completed", "no_show", "cancelled"] } }, required: ["status"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const where: Record<string, unknown> = { clientId: found.client.id, status: { in: ["pending", "confirmed"] } };
      if (a.date) {
        const day = new Date(`${a.date}T00:00:00`);
        where.startAt = { gte: day, lt: new Date(day.getTime() + 86400000) };
      }
      const list = await db.booking.findMany({ where, orderBy: { startAt: "asc" }, take: 5 });
      if (!list.length) return { error: "no encuentro citas activas de ese cliente (con ese filtro)" };
      if (list.length > 1 && !a.date) return { varias: true, citas: list.map((b) => ({ fecha: ymd(b.startAt), hora: hhmm(b.startAt) })), nota: "indica date para elegir" };
      const booking = list[0];
      const status = String(a.status);
      await db.booking.updateMany({ where: { id: booking.id }, data: { status, confirmedAt: status === "confirmed" ? new Date() : undefined, cancelledAt: status === "cancelled" ? new Date() : undefined } });
      if (status === "completed") {
        const { accrueVisit } = await import("../loyalty");
        await accrueVisit(db, booking.clientId, booking.priceCents);
      }
      if (status === "no_show") await db.client.updateMany({ where: { id: booking.clientId }, data: { noShows: { increment: 1 } } });
      if (status === "cancelled") await recoverGapForBooking(tenantId, booking.id).catch(() => null);
      await logAudit({ tenantId, actor, action: `booking.${status}`, entity: "booking", entityId: booking.id, summary: `Asistente IA · ${found.client.name} · ${ymd(booking.startAt)} ${hhmm(booking.startAt)}` });
      return { ok: true, cliente: found.client.name, fecha: ymd(booking.startAt), hora: hhmm(booking.startAt), nuevo_estado: status };
    },
  },
  {
    name: "pause_bot",
    description: "Pausa o reactiva el bot de WhatsApp en la conversación de un cliente (pausado = atiende un humano).",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, paused: { type: "boolean" } }, required: ["paused"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const conv = await db.waConversation.findFirst({ where: { phone: found.client.phone } });
      if (!conv) return { error: "ese cliente no tiene conversación de WhatsApp" };
      await db.waConversation.updateMany({ where: { id: conv.id }, data: { botPaused: Boolean(a.paused) } });
      await logAudit({ tenantId, actor, action: "bot.pause", entity: "conversation", entityId: conv.id, summary: `Asistente IA · bot ${a.paused ? "pausado" : "reactivado"} para ${found.client.name}` });
      return { ok: true, cliente: found.client.name, bot_pausado: Boolean(a.paused) };
    },
  },
  {
    name: "send_whatsapp",
    description: "Envía un mensaje de WhatsApp del negocio a un cliente (respuesta manual). SENSIBLE: muestra el texto exacto al dueño y confirma antes de enviar. Solo funciona si el cliente escribió en las últimas 24h (límite de WhatsApp).",
    mutates: true,
    input_schema: { type: "object", properties: { ...CLIENT_ID_PROPS, text: { type: "string" } }, required: ["text"] },
    run: async (a, { db, tenantId, actor }) => {
      const found = await findClientStrict(db, a);
      if ("error" in found) return found;
      const body = String(a.text).trim().slice(0, 1000);
      if (!body) return { error: "mensaje vacío" };
      try {
        await sendWa(tenantId, found.client.phone, body, { kind: "manual", clientId: found.client.id, meta: { by: actor } });
      } catch (err) {
        const msg = String(err);
        return { ok: false, error: msg.includes("131047") ? "WhatsApp no permite escribirle: han pasado más de 24h desde su último mensaje" : "no se pudo enviar el mensaje" };
      }
      await logAudit({ tenantId, actor, action: "wa.manual", entity: "client", entityId: found.client.id, summary: `Asistente IA · WhatsApp a ${found.client.name}: ${body.slice(0, 50)}` });
      return { ok: true, enviado_a: found.client.name };
    },
  },
];

const ALL = [...READ_TOOLS, ...CONVERSATION_TOOLS, ...ACTION_TOOLS, ...MANAGEMENT_TOOLS];

export function getTools(opts: { allowActions: boolean }): AiTool[] {
  return ALL.filter((t) => (t.mutates ? opts.allowActions : true));
}

/** Selector explícito para el chat de profesionales. No depende del rol que
 * pudiera describir el modelo y no comparte herramientas de dirección. */
export function getBarberTools(): AiTool[] {
  return BARBER_READ_TOOLS;
}
