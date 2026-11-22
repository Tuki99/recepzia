// Ruby — acciones del asistente con confirmación del usuario.
//
// El modelo NUNCA ejecuta una acción. Cuando llama a una herramienta que
// modifica datos, aquí se convierte en una PROPUESTA: se le contesta "pendiente
// de confirmación" y se devuelve al navegador una tarjeta firmada (tenant +
// usuario + herramienta + argumentos, caduca en 10 min). Solo cuando el usuario
// pulsa «Confirmar», /api/assistant/execute verifica la firma, reclama el
// nonce (una sola vez) y ejecuta exactamente lo firmado con los permisos que
// tenga ESE usuario en ESE momento.
import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { signActionProposal, verifyActionProposal } from "../jwt";
import type { TenantDb } from "../tenant-db";
import { normalizePhone } from "../phone";
import { getTools, findBarber, findService, findClientStrict, type AiTool, type ToolCtx } from "./tools";

/** Acciones que aún no se ofrecen desde el chat (pendiente de decisión). */
export const EXCLUDED_ACTIONS = new Set(["send_whatsapp"]);
/** Máximo de propuestas por respuesta: evita tarjetas en cascada. */
const MAX_PROPOSALS = 5;
const TTL_SEC = 600;
/** Clave interna con la «huella» firmada de lo resuelto (no llega a la herramienta). */
const FP = "__fp";

const TITLES: Record<string, string> = {
  create_booking: "Crear cita",
  cancel_booking: "Cancelar cita y ofrecer el hueco",
  reschedule_booking: "Mover cita",
  update_client: "Editar ficha de cliente",
  set_client_vip: "Cambiar VIP",
  set_client_block: "Bloquear o desbloquear cliente",
  create_service: "Crear servicio",
  update_service: "Cambiar servicio",
  set_barber_schedule: "Cambiar horario",
  add_schedule_exception: "Día libre / vacaciones",
  remove_schedule_exception: "Quitar día libre",
  update_loyalty_settings: "Cambiar programa de fidelidad",
  add_to_waitlist: "Apuntar en la lista de espera",
  remove_from_waitlist: "Quitar de la lista de espera",
  set_booking_status: "Cambiar estado de una cita",
  pause_bot: "Pausar o reanudar a Ruby en un chat",
  send_whatsapp: "Enviar WhatsApp",
};

const FIELDS: Record<string, string> = {
  clientName: "Cliente",
  clientPhone: "Teléfono",
  serviceName: "Servicio",
  date: "Día",
  time: "Hora",
  barberName: "Profesional",
  newDate: "Nuevo día",
  newTime: "Nueva hora",
  newBarberName: "Nuevo profesional",
  newName: "Nuevo nombre",
  newPhone: "Nuevo teléfono",
  email: "Email",
  notes: "Notas",
  birthday: "Cumpleaños",
  preferredBarberName: "Profesional habitual",
  vip: "VIP",
  blocked: "Bloqueado",
  name: "Nombre",
  durationMin: "Duración (min)",
  priceEur: "Precio (€)",
  newPriceEur: "Nuevo precio (€)",
  newDurationMin: "Nueva duración (min)",
  active: "Activo",
  week: "Semana",
  items: "Horario",
  note: "Motivo",
  enabled: "Activado",
  target: "Visitas para el premio",
  reward: "Premio",
  status: "Nuevo estado",
  paused: "Pausar",
  text: "Mensaje",
};
const HIDDEN = new Set(["id"]);
const STATUS: Record<string, string> = { pending: "Sin confirmar", confirmed: "Confirmada", completed: "Hecha", no_show: "No vino", cancelled: "Cancelada" };

function show(key: string, v: unknown): string {
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (key === "status" && typeof v === "string") return STATUS[v] ?? v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split("-").reverse().join("/");
  if (Array.isArray(v)) return `${v.length} ${v.length === 1 ? "tramo" : "tramos"}`;
  if (v && typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Texto de la tarjeta: exactamente lo que se ejecutará, con nombres claros. */
export function describeAction(tool: string, args: Record<string, unknown>): { title: string; lines: [string, string][] } {
  const lines: [string, string][] = [];
  for (const [k, v] of Object.entries(args)) {
    if (HIDDEN.has(k) || v === undefined || v === null || v === "") continue;
    lines.push([FIELDS[k] ?? k, show(k, v)]);
  }
  return { title: TITLES[tool] ?? tool, lines };
}

/**
 * Resuelve contra la base de datos a QUIÉN o QUÉ afecta el cambio (servicio,
 * profesional, cliente), igual que lo hará la herramienta al ejecutarse. La
 * tarjeta enseña lo resuelto, no lo que escribió el modelo; si es ambiguo no
 * hay propuesta. La «huella» (ids) se firma y se recomprueba al confirmar.
 */
export async function resolveRefs(
  db: TenantDb,
  tool: string,
  args: Record<string, unknown>
): Promise<{ error: string; options?: unknown } | { lines: [string, string][]; fingerprint: string }> {
  const lines: [string, string][] = [];
  const ids: string[] = [];
  if (typeof args.serviceName === "string" && args.serviceName) {
    const s = await findService(db, args.serviceName, { includeInactive: tool === "update_service" });
    if (!s) {
      const all = await db.service.findMany({ select: { name: true } });
      return { error: `no está claro qué servicio es «${args.serviceName}» (no existe o hay varios parecidos): pregunta cuál`, options: all.map((x) => x.name) };
    }
    lines.push(["Servicio", s.name]);
    ids.push(`s:${s.id}`);
  }
  for (const key of ["barberName", "newBarberName", "preferredBarberName"] as const) {
    const v = args[key];
    if (typeof v !== "string" || !v) continue;
    const b = await findBarber(db, v);
    if (!b) {
      const all = await db.barber.findMany({ where: { active: true }, select: { name: true } });
      return { error: `no está claro qué profesional es «${v}»: pregunta cuál`, options: all.map((x) => x.name) };
    }
    lines.push([FIELDS[key], b.name]);
    ids.push(`${key}:${b.id}`);
  }
  const needsClient = typeof args.clientPhone === "string" || typeof args.clientName === "string";
  // create_booking puede crear un cliente nuevo: solo se resuelve si ya existe.
  if (needsClient) {
    const found = await findClientStrict(db, args);
    if ("client" in found && found.client) {
      lines.push(["Cliente", `${found.client.name} · ${found.client.phone}`]);
      ids.push(`c:${found.client.id}`);
    } else if (tool === "create_booking" && args.clientPhone && !(await db.client.findFirst({ where: { phone: normalizePhone(String(args.clientPhone)) } }))) {
      lines.push(["Cliente", `Nuevo: ${String(args.clientName ?? "")} · ${String(args.clientPhone)}`]);
    } else {
      return { error: ("error" in found ? found.error : "no encuentro al cliente") + ": pregunta cuál", options: "candidatos" in found ? found.candidatos : undefined };
    }
  }
  return { lines, fingerprint: ids.join("|") };
}

/** Une lo resuelto con el resto de datos: lo resuelto sustituye al texto del modelo. */
function cardLines(tool: string, args: Record<string, unknown>, resolved: [string, string][]): [string, string][] {
  const skip = new Set(["serviceName", "barberName", "newBarberName", "preferredBarberName", "clientName", "clientPhone"]);
  const rest = describeAction(tool, Object.fromEntries(Object.entries(args).filter(([k]) => !skip.has(k)))).lines;
  return [...resolved, ...rest];
}

export interface ActionProposal {
  token: string;
  tool: string;
  title: string;
  lines: [string, string][];
  expiresAt: string;
}

export type PendingAction = { tool: string; args: Record<string, unknown>; lines?: [string, string][]; fingerprint?: string };

/** Herramientas del dueño: las de lectura tal cual; las que modifican, como proponedoras. */
export function proposingTools(collect: PendingAction[]): AiTool[] {
  return getTools({ allowActions: true })
    .filter((t) => !EXCLUDED_ACTIONS.has(t.name))
    .map((t) =>
      t.mutates
        ? {
            ...t,
            run: async (args: Record<string, unknown>, ctx: ToolCtx) => {
              if (collect.length >= MAX_PROPOSALS) {
                return { estado: "rechazada", motivo: `máximo ${MAX_PROPOSALS} cambios por mensaje; pide al usuario que confirme estos primero` };
              }
              const r = await resolveRefs(ctx.db, t.name, args);
              if ("error" in r) return { estado: "sin_propuesta", error: r.error, opciones: r.options };
              const lines = cardLines(t.name, args, r.lines);
              collect.push({ tool: t.name, args, lines, fingerprint: r.fingerprint });
              return {
                estado: "propuesta_pendiente_de_confirmacion",
                nota: "NO está hecho. El usuario ve una tarjeta con este cambio y decide con «Confirmar». No digas que se ha hecho.",
                propuesta: { titulo: TITLES[t.name] ?? t.name, datos: Object.fromEntries(lines) },
              };
            },
          }
        : t
    );
}

export async function signProposals(collect: PendingAction[], who: { tenantId: string; userId: string }): Promise<ActionProposal[]> {
  const expiresAt = new Date(Date.now() + TTL_SEC * 1000).toISOString();
  return Promise.all(
    collect.slice(0, MAX_PROPOSALS).map(async (p) => ({
      token: await signActionProposal({ t: who.tenantId, u: who.userId, tool: p.tool, args: { ...p.args, [FP]: p.fingerprint ?? "" }, n: randomUUID() }, TTL_SEC),
      tool: p.tool,
      title: TITLES[p.tool] ?? p.tool,
      lines: p.lines ?? describeAction(p.tool, p.args).lines,
      expiresAt,
    }))
  );
}

export type ExecuteResult =
  | { ok: true; title: string; result: unknown }
  | { ok: false; error: string; result?: unknown };

/**
 * Ejecuta una propuesta confirmada. `who` sale de la sesión revalidada en el
 * servidor; `ctx` lleva los permisos actuales. Nada procede del navegador salvo
 * el token, y el token solo vale para su negocio, su usuario y una vez.
 */
export async function executeProposal(token: string, who: { tenantId: string; userId: string }, ctx: ToolCtx): Promise<ExecuteResult> {
  const claims = await verifyActionProposal(token);
  if (!claims) return { ok: false, error: "La propuesta ha caducado o no es válida. Pídeselo de nuevo a Ruby." };
  if (claims.t !== who.tenantId || claims.u !== who.userId) return { ok: false, error: "Esta propuesta es de otra sesión." };
  if (EXCLUDED_ACTIONS.has(claims.tool)) return { ok: false, error: "Esta acción no está disponible desde el chat." };
  const tool = getTools({ allowActions: true }).find((t) => t.name === claims.tool && t.mutates);
  if (!tool) return { ok: false, error: "Acción desconocida." };
  const { [FP]: signedFp, ...args } = claims.args;
  const title = TITLES[claims.tool] ?? claims.tool;

  // Lo que se va a tocar tiene que ser lo mismo que vio el usuario en la tarjeta.
  const now = await resolveRefs(ctx.db, claims.tool, args);
  if ("error" in now || now.fingerprint !== String(signedFp ?? "")) {
    return { ok: false, error: "Los datos han cambiado desde la propuesta (o ya no está claro a quién afecta). Pídeselo de nuevo a Ruby." };
  }

  // Un solo uso: el id del registro de auditoría es el nonce; un segundo clic
  // (o una repetición del token) choca con la clave primaria y no ejecuta nada.
  try {
    await prisma.auditLog.create({
      data: {
        id: `aiact_${claims.n}`,
        tenantId: who.tenantId,
        actor: ctx.actor,
        action: "ai.action.confirmed",
        entity: "assistant",
        entityId: claims.tool,
        summary: `Ruby (confirmado por ${ctx.actor}) · ${title}`.slice(0, 180),
        meta: JSON.stringify({ args }),
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Esta propuesta ya se confirmó." };
    }
    throw e;
  }

  let result: unknown;
  try {
    result = await tool.run(args, ctx);
  } catch (e) {
    console.error(`assistant action ${claims.tool} failed`, e);
    await prisma.auditLog.update({ where: { id: `aiact_${claims.n}` }, data: { action: "ai.action.failed" } }).catch(() => {});
    return { ok: false, error: "No se pudo completar el cambio. No se ha modificado nada más." };
  }
  const r = result as { ok?: boolean; error?: string } | null;
  if (r && (r.ok === false || typeof r.error === "string")) {
    await prisma.auditLog.update({ where: { id: `aiact_${claims.n}` }, data: { action: "ai.action.failed" } }).catch(() => {});
    return { ok: false, error: r.error || "No se pudo completar el cambio.", result };
  }
  return { ok: true, title, result };
}

/** Resultado legible (una o dos líneas) para la tarjeta tras ejecutar. */
export function summarizeResult(result: unknown): string {
  if (!result || typeof result !== "object") return "Hecho.";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(result as Record<string, unknown>)) {
    if (k === "ok") continue;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      parts.push(Object.entries(v as Record<string, unknown>).map(([kk, vv]) => `${kk.replace(/_/g, " ")}: ${show(kk, vv)}`).join(" · "));
    } else if (Array.isArray(v)) {
      parts.push(`${k.replace(/_/g, " ")}: ${v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ")}`);
    } else {
      parts.push(`${k.replace(/_/g, " ")}: ${show(k, v)}`);
    }
  }
  return parts.join("\n").slice(0, 400) || "Hecho.";
}
