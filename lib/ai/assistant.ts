// Ruby — asistente IA del local, AISLADO por tenant. Usa la capa conmutable.
import "server-only";
import type { TenantDb } from "../tenant-db";
import { getTools, READ_TOOLS } from "./tools";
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
}

function systemPrompt(shopName: string, role: string, allowActions: boolean): string {
  const now = new Date();
  const fecha = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} de ${MONTHS[now.getMonth()]} de ${now.getFullYear()}`;
  const lines = [
    `Eres el asistente inteligente de ${shopName}, una barbería. Hoy es ${fecha}.`,
    `Respondes en español, BREVE y directo, al ${role === "admin" ? "admin de Recepzia" : "propietario"}.`,
    `Para CUALQUIER dato usa las herramientas: leen la base de datos real en vivo de ESTA barbería. NUNCA inventes cifras ni nombres.`,
    `Formatea el dinero en euros (ej. 268 €). Usa viñetas cortas. Si te preguntan algo ajeno al negocio, recuérdale que solo gestionas esta barbería.`,
    `Fechas en YYYY-MM-DD y horas en HH:MM. Hoy es ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.`,
  ];
  if (allowActions) {
    lines.push(
      `PUEDES EJECUTAR ACCIONES: agendar (create_booking), cancelar (cancel_booking, recupera el hueco) y reprogramar (reschedule_booking).`,
      `Antes de crear o cambiar una cita, resume lo que harás y pide confirmación salvo que el usuario ya te lo confirmara. Después confirma el resultado real que devuelva la herramienta.`
    );
  }
  return lines.join("\n");
}

async function fallbackOverview(ctx: AssistantCtx, note: string): Promise<AssistantResult> {
  const overview = (await READ_TOOLS.find((t) => t.name === "get_overview")!.run({}, { role: ctx.role, actor: ctx.actor, tenantId: ctx.tenantId, db: ctx.db })) as {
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

export async function askAssistant(
  question: string,
  history: ChatTurn[],
  ctx: AssistantCtx,
  opts: { provider?: Provider } = {}
): Promise<AssistantResult> {
  const provider = resolveProvider(opts.provider);
  const avail = providerAvailable(provider);
  if (!avail.ok) return fallbackOverview(ctx, `⚠️ El asistente conversacional necesita un proveedor de IA activo (${avail.reason}). Mientras tanto te doy el resumen automático.`);

  const allowActions = ctx.role === "owner" || ctx.role === "admin";
  const tools = getTools({ allowActions });
  const messages: ChatTurn[] = [...history.slice(-8), { role: "user", content: question }];

  try {
    const res = await runAgent({
      system: systemPrompt(ctx.tenantName, ctx.role, allowActions),
      messages,
      tools,
      ctx: { role: ctx.role, actor: ctx.actor, tenantId: ctx.tenantId, db: ctx.db },
      provider,
    });
    return { answer: res.answer, usedTools: res.usedTools, provider: res.provider };
  } catch (err) {
    const msg = provider === "ollama"
      ? `⚠️ No pude contactar con el modelo local (Ollama). Comprueba que está arrancado. Detalle: ${String(err).slice(0, 120)}`
      : `⚠️ Error con el proveedor de IA (${provider}). Detalle: ${String(err).slice(0, 120)}`;
    return fallbackOverview(ctx, msg);
  }
}
