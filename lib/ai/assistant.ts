// Ruby — asistente IA del local, AISLADO por tenant. Usa la capa conmutable.
import "server-only";
import type { TenantDb } from "../tenant-db";
import { BARBER_READ_TOOLS, getBarberTools, getTools, READ_TOOLS, type ToolCtx } from "./tools";
import { runAgent, resolveProvider, providerAvailable, type Provider } from "./llm";
import { WEEKDAYS, MONTHS } from "../constants";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AssistantResult {
  answer: string;
  usedTools: string[];
  provider?: Provider;
  degraded?: boolean;
}
export interface AssistantCtx {
  role: string;
  actor: string;
  tenantId: string;
  tenantName: string;
  db: TenantDb;
  /** Solo se rellena desde una sesión revalidada en servidor. */
  barberId?: string | null;
  barberName?: string;
  canSeeClientPhones?: boolean;
  canSeeRevenue?: boolean;
  canEditClients?: boolean;
}

function toolCtx(ctx: AssistantCtx): ToolCtx {
  return {
    role: ctx.role,
    actor: ctx.actor,
    tenantId: ctx.tenantId,
    db: ctx.db,
    barberId: ctx.barberId,
    canSeeClientPhones: ctx.canSeeClientPhones,
    canSeeRevenue: ctx.canSeeRevenue,
    canEditClients: ctx.canEditClients,
  };
}

function systemPrompt(ctx: AssistantCtx, allowActions: boolean): string {
  const now = new Date();
  const fecha = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} de ${MONTHS[now.getMonth()]} de ${now.getFullYear()}`;
  const isBarber = ctx.role === "barber";
  const lines = [
    `Eres el ${isBarber ? "ASISTENTE DE JORNADA" : "ASISTENTE DE DIRECCIÓN"} de ${ctx.tenantName}, un negocio de este sector. Hoy es ${fecha}.`,
    isBarber
      ? `Hablas con ${ctx.barberName || "un profesional"}. Respondes en español, breve y práctico para trabajar entre citas.`
      : `Hablas con ${ctx.role === "admin" ? "el admin de Recepzia" : "el propietario del negocio"}: respondes en español, breve y directo, como una mano derecha de confianza.`,
    `Para CUALQUIER dato usa las herramientas: consultan datos reales en vivo de ESTE negocio. NUNCA inventes cifras, nombres ni disponibilidad.`,
    `Formato: markdown simple — **negritas** y viñetas cortas (- ). Sin títulos grandes ni tablas. Dinero en euros (ej. 268 €).`,
    `Fechas en YYYY-MM-DD y horas en HH:MM. Hoy es ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.`,
    `Si te preguntan algo ajeno al negocio, recuérdale con simpatía que solo gestionas este negocio.`,
    `Este chat es solo de consulta: no puede crear, cambiar, cancelar ni confirmar citas, ni enviar mensajes. Si te piden una acción, explica el paso adecuado dentro del panel sin afirmar que la has hecho.`,
  ];
  if (isBarber) {
    lines.push(
      `ALCANCE ESTRICTO: solo dispones de la agenda, disponibilidad, servicios, horario, actividad y clientes vinculados a las citas propias de ${ctx.barberName || "este profesional"}.`,
      `Nunca pidas ni intentes inferir datos de otros profesionales, agenda global, ingresos del local, WhatsApp, lista de espera, fichas privadas, email, notas internas, puntos o historiales ajenos. Si preguntan por ello, indica que deben consultarlo con la persona responsable.`,
      `No llames herramientas que no necesites y no reveles teléfonos salvo que una herramienta los haya devuelto expresamente.`
    );
  }
  if (allowActions) {
    lines.push(
      `TIENES CONTROL TOTAL DEL NEGOCIO: citas (crear, cancelar, reprogramar, confirmar/completar/no-show), clientes (ficha, notas, VIP, bloqueo), servicios y precios, horarios y vacaciones del equipo, fidelidad, lista de espera, y el WhatsApp (pausar el bot de una conversación o enviar un mensaje manual del negocio).`,
      `CONFIRMACIÓN OBLIGATORIA: antes de ejecutar acciones destructivas o sensibles (cancelar citas, bloquear clientes, cambiar precios, borrar de la lista de espera, poner vacaciones, enviar un WhatsApp), RESUME exactamente lo que vas a hacer y espera un "sí" claro del usuario en el chat. Las consultas y ediciones menores (notas, VIP, completar una cita que ya ha pasado) puedes ejecutarlas directamente.`,
      `Tras cada acción, confirma con el resultado REAL que devuelva la herramienta — jamás des por hecha una acción cuya herramienta no hayas llamado en este turno.`,
      `Si una herramienta devuelve varios candidatos (p. ej. dos clientes con el mismo nombre), pregunta cuál antes de actuar.`
    );
  }
  return lines.join("\n");
}

async function fallbackOverview(ctx: AssistantCtx, note: string): Promise<AssistantResult> {
  const overview = (await READ_TOOLS.find((t) => t.name === "get_overview")!.run({}, toolCtx(ctx))) as {
    hoy: { citas: number; pendientes_confirmar: number; ingresos_previstos_eur: number; ocupacion_pct: number };
    semana: { ingresos_eur: number };
    mes: { ingresos_eur: number };
    whatsapp_sin_leer: number;
    lista_espera: number;
  };
  const answer =
    `${note}\n\nResumen del local en vivo:\n` +
    `• Hoy: ${overview.hoy.citas} citas (${overview.hoy.pendientes_confirmar} por confirmar), ${overview.hoy.ingresos_previstos_eur} € previstos, ${overview.hoy.ocupacion_pct}% de ocupación.\n` +
    `• Esta semana: ${overview.semana.ingresos_eur} €. Este mes: ${overview.mes.ingresos_eur} €.\n` +
    `• WhatsApp sin leer: ${overview.whatsapp_sin_leer}. En lista de espera: ${overview.lista_espera}.`;
  return { answer, usedTools: ["get_overview"], degraded: true };
}

async function fallbackBarberOverview(ctx: AssistantCtx, note: string): Promise<AssistantResult> {
  const tool = BARBER_READ_TOOLS.find((t) => t.name === "get_my_day");
  if (!tool || !ctx.barberId) {
    return { answer: `${note}\n\nNo encuentro un perfil profesional activo vinculado a esta sesión. Pide al dueño que lo revise.`, usedTools: [], degraded: true };
  }
  const day = (await tool.run({}, toolCtx(ctx))) as {
    fecha?: string;
    barbero?: string;
    total_citas?: number;
    pendientes_confirmar?: number;
    citas?: { hora: string; cliente: string; servicio: string; estado: string }[];
    error?: string;
  };
  if (day.error) return { answer: `${note}\n\n${day.error}.`, usedTools: ["get_my_day"], degraded: true };
  const next = day.citas?.find((b) => b.estado === "pending" || b.estado === "confirmed");
  const answer =
    `${note}\n\nTu jornada en vivo (${day.fecha || "hoy"}):\n` +
    `• ${day.total_citas || 0} citas; ${day.pendientes_confirmar || 0} pendientes de confirmar.` +
    (next ? `\n• Próxima activa: ${next.hora} · ${next.cliente} · ${next.servicio}.` : "\n• No tienes más citas activas en agenda.");
  return { answer, usedTools: ["get_my_day"], degraded: true };
}

function fallbackForScope(ctx: AssistantCtx, note: string): Promise<AssistantResult> {
  return ctx.role === "barber" ? fallbackBarberOverview(ctx, note) : fallbackOverview(ctx, note);
}

export async function askAssistant(
  question: string,
  history: ChatTurn[],
  ctx: AssistantCtx,
  opts: { provider?: Provider } = {}
): Promise<AssistantResult> {
  if (ctx.role === "barber" && !ctx.barberId) {
    return { answer: "No encuentro tu perfil de profesional. Pide al dueño que vincule tu acceso con tu ficha antes de usar el asistente.", usedTools: [], degraded: true };
  }
  const provider = resolveProvider(opts.provider);
  const avail = providerAvailable(provider);
  if (!avail.ok) return fallbackForScope(ctx, `⚠️ El asistente necesita un motor de IA configurado en el servidor. Mientras tanto te doy el resumen automático.`);

  // La confirmación era solo una instrucción al modelo: no constituía una
  // frontera de seguridad y el servidor podía ejecutar una mutación sin un
  // consentimiento verificable. Hasta introducir un protocolo firmado de
  // propuesta/confirmación/ejecución, este canal se limita a lectura.
  const allowActions = false;
  const tools = ctx.role === "barber" ? getBarberTools() : getTools({ allowActions: false });
  const messages: ChatTurn[] = [...history.slice(-8), { role: "user", content: question }];

  try {
    const res = await runAgent({
      system: systemPrompt(ctx, allowActions),
      messages,
      tools,
      ctx: toolCtx(ctx),
      provider,
      maxSteps: 8, // más herramientas: las consultas compuestas necesitan más pasos
    });
    return { answer: res.answer, usedTools: res.usedTools, provider: res.provider };
  } catch (err) {
    const msg = provider === "ollama"
      ? `⚠️ No pude contactar con el modelo local (Ollama). Comprueba que está arrancado. Detalle: ${String(err).slice(0, 120)}`
      : `⚠️ Error con el proveedor de IA (${provider}). Detalle: ${String(err).slice(0, 120)}`;
    return fallbackForScope(ctx, msg);
  }
}
