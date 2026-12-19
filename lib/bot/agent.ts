// Ruby — orquestador de la capa de IA conversacional del bot de WhatsApp.
// tryAgentTurn devuelve la respuesta del agente, o null para que el motor de
// reglas siga el turno (cadena de degradación completa: env apagada → sin key
// → presupuesto agotado → error de API → siempre reglas, nunca silencio).
import "server-only";
import { settingSync } from "../settings";
import type { TenantDb } from "../tenant-db";
import { runAgent, providerAvailable, type Provider } from "../ai/llm";
import { getTenant } from "../tenant";
import { buildBotPrompts } from "./prompt";
import { getBotTools, type BotToolCtx } from "./agent-tools";
import { checkBudget, recordUsage } from "./spend";
import { isDemoSlug } from "../demo";
import { demoHubId } from "../demo-hub";

/** Proveedor del BOT (independiente de LLM_PROVIDER, que es del dashboard). */

/** Modelo del bot para un negocio: el «en prueba» si el negocio está en la
 * lista de prueba (Ajustes del administrador); si no, el general. Así un
 * modelo nuevo se valida en la demo sin tocar a los clientes reales. */
export function botEffort(): "low" | "medium" | "high" {
  const v = settingSync("ai.bot.effort");
  return v === "low" || v === "high" ? v : "medium";
}

export function botModelFor(slug: string): string {
  const testModel = settingSync("ai.bot.testModel");
  const testSlugs = (settingSync("ai.bot.testTenants") || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (testModel && testSlugs.includes(slug)) return testModel;
  return settingSync("ai.bot.model") || "claude-haiku-4-5-20251001";
}

export function botProviderEnabled(): Provider | null {
  const p = (settingSync("ai.bot.provider") || "").toLowerCase();
  if (p !== "openai" && p !== "ollama" && p !== "anthropic") return null;
  return providerAvailable(p).ok ? p : null;
}

export async function tryAgentTurn(args: {
  tenantId: string;
  db: TenantDb;
  conv: { id: string; state: string; context: string; clientId: string | null };
  client: { id: string; name: string; botNotes?: string | null } | null;
  phone: string;
  text: string;
  /** false en el simulador del panel: no cuenta para el cupo del plan. */
  countQuota?: boolean;
}): Promise<{ answer: string } | null> {
  const { tenantId, db, conv, client, phone } = args;
  try {
    const provider = botProviderEnabled();
    if (!provider) return null;

    const tenant = await getTenant(tenantId);
    if (!tenant) return null;

    // Demo por sector: los negocios ficticios comparten el tope diario del
    // número de la demo (el mismo que tenía antes de repartirse por sectores).
    const demo = isDemoSlug(tenant.slug);
    const budgetId = demo ? (await demoHubId()) ?? tenantId : tenantId;
    if (!(await checkBudget(budgetId, tenant.timezone))) return null;

    const prompts = await buildBotPrompts(tenantId, db, client ? { id: client.id, name: client.name, botNotes: client.botNotes || "" } : null);
    if (!prompts) return null; // negocio sin configurar → reglas

    // Historial: últimos 30 mensajes (el texto entrante ya está registrado por
    // recordIncoming, así que el último turno "user" es este mensaje). Claude
    // exige que el primer turno sea "user" → recortar asistentes iniciales.
    // Caso real que fijó el 30: con 12, una reserva a mitad de conversación
    // caía fuera de la ventana y el bot "olvidaba" el día/hora ya acordados.
    const recent = await db.waMessage.findMany({
      where: { conversationId: conv.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const ordered = recent.reverse();
    while (ordered.length && ordered[0].direction !== "in") ordered.shift();
    if (!ordered.length) return null;
    const messages = ordered.map((m) => ({
      role: m.direction === "in" ? ("user" as const) : ("assistant" as const),
      content: m.body,
    }));

    const ctx: BotToolCtx = {
      role: "client",
      actor: "Ruby (IA)",
      tenantId,
      db,
      phone,
      clientId: client?.id ?? conv.clientId ?? null,
      convId: conv.id,
      tz: tenant.timezone,
      stepMin: tenant.slotStepMin ?? 15,
    };

    const agentInput = {
      system: prompts.system,
      volatileSystem: prompts.volatileSystem,
      messages,
      tools: getBotTools({ allowAbuseBlock: tenant.autoBlockAbuse }),
      ctx,
      provider,
      model: botModelFor(tenant.slug),
      // Haiku 5.5 con «low» se saltaba pasos (no reservaba con «con quien esté libre»).
      effort: botEffort(),
      maxTokens: 500,
      maxSteps: 5,
      promptCache: provider === "anthropic",
    };
    let result = await runAgent(agentInput);
    await recordUsage(budgetId, result.usage, tenant.timezone).catch(() => {});

    // GUARDARRAÍLES anti-palabras-sin-hechos (ambos de casos reales):
    // 1) Confirmación fantasma: "¡Listo! Tu cita está confirmada ✅" SIN llamar
    //    a crear_cita → el cliente cree que tiene cita y la agenda está vacía.
    // 2) Promesa sin acción: "Déjame buscar huecos…" SIN llamar a buscar_huecos
    //    → el bot se queda "pensando" para siempre y el cliente tiene que
    //    insistir ("y bien?"). Ambos fuerzan UNA rectificación.
    // «cancelada»/«movida» también: Haiku 4.5 dijo «✅ Cita cancelada» sin llamar
    // a cancelar_mi_cita (prueba del 22-nov) y la cita seguía en la agenda.
    const CONFIRMED_RX = /confirmad[ao]|cancelad[ao]|anulad[ao]|movid[ao]|cambiad[ao] de hora|reservad[ao]|agendad[ao]|apuntad[ao]\b|¡listo|queda hecha|cita está (?:lista|hecha)|ya tienes tu cita/i;
    const PROMISE_RX = /d[eé]jame (?:buscar|mirar|comprobar|ver)|voy a (?:buscar|mirar|comprobar|revisar)|un momento|un segundo|ahora te (?:busco|miro|digo|confirmo)|d[eé]jame que/i;
    const WRITE_TOOLS = ["crear_cita", "reprogramar_mi_cita", "cancelar_mi_cita", "apuntar_lista_espera", "registrar_cliente", "bloquear_por_abuso"];
    let correction: string | null = null;
    if (CONFIRMED_RX.test(result.answer) && !result.usedTools.some((t) => WRITE_TOOLS.includes(t))) {
      correction =
        "AVISO DEL SISTEMA: tu último borrador confirma una acción pero NO has llamado a ninguna herramienta en este turno — en la agenda NO existe nada. " +
        "Si el cliente acaba de confirmar, llama AHORA a la herramienta correspondiente (crear_cita / reprogramar_mi_cita / cancelar_mi_cita / apuntar_lista_espera) con los datos acordados y responde según su resultado real. " +
        "Si te falta algún dato, pídeselo. No vuelvas a confirmar nada sin el ok de la herramienta.";
    } else if (PROMISE_RX.test(result.answer) && result.usedTools.length === 0) {
      correction =
        "AVISO DEL SISTEMA: tu último borrador PROMETE buscar o comprobar algo, pero no has llamado a ninguna herramienta — el cliente se quedaría esperando para siempre. " +
        "Llama AHORA a la herramienta que toque (normalmente buscar_huecos) y responde en este mismo turno con el resultado real. Nunca digas 'déjame buscar': busca.";
    }
    if (correction) {
      console.warn(`bot-ia: palabras sin hechos detectadas (tenant ${tenantId}) — forzando rectificación`);
      result = await runAgent({
        ...agentInput,
        messages: [...messages, { role: "assistant" as const, content: result.answer }, { role: "user" as const, content: correction }],
      });
      await recordUsage(budgetId, result.usage, tenant.timezone).catch(() => {});
    }

    let answer = (result.answer || "").trim();
    // Escalada a humano bien rematada: si pausó el bot pero su despedida quedó
    // vacía o robótica, el cliente debe saber SIEMPRE que le atenderá una persona.
    const ROBOTIC = answer.startsWith("No he sabido responder") || answer.startsWith("La consulta era demasiado compleja");
    if (result.usedTools.includes("pasar_con_humano") && (!answer || ROBOTIC)) {
      answer = "Te paso con el equipo 🙌 En cuanto puedan te atienden por aquí mismo.";
    } else if (ROBOTIC) {
      // El fallback robótico de runAgent nunca debe llegar al cliente: mejor
      // que responda el motor de reglas con su menú.
      return null;
    }
    if (!answer) return null;
    // La IA ha contestado de verdad: cuenta para el cupo mensual del plan
    // (una vez por cliente y ventana de 24 h). Nunca bloquea la respuesta.
    if (args.countQuota !== false && !demo) {
      const { countConversation } = await import("../quota");
      await countConversation(tenantId, conv.id).catch((e) => console.error(`cupo: fallo contando (tenant ${tenantId})`, e));
    }
    return { answer };
  } catch (e) {
    console.error(`bot-ia: error del agente, degradando a reglas (tenant ${tenantId})`, e);
    const { recordIncident } = await import("../incidents");
    await recordIncident(tenantId, "ai_error", `La IA falló y el asistente contestó con respuestas básicas: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`, 30);
    return null;
  }
}
