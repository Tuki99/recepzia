// Ruby — capa de IA conmutable. Un mismo agente con tool-calling sobre 3 backends:
//  · openai    → API de ChatGPT (cloud)
//  · ollama    → modelo local en el server (API compatible con OpenAI)
//  · anthropic → Claude (cloud)
// Se elige con LLM_PROVIDER o por petición. Las herramientas son las mismas.
import "server-only";
import { settingSync } from "../settings";
import type { AiTool, ToolCtx } from "./tools";

export type Provider = "openai" | "ollama" | "anthropic";

export interface AgentTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AgentInput {
  system: string; // bloque ESTABLE (con promptCache, es el prefijo cacheable)
  // Bloque volátil del system (fecha/hora, ficha del cliente): va DESPUÉS del
  // breakpoint de caché para no invalidar el prefijo estable en cada turno.
  volatileSystem?: string;
  messages: AgentTurn[]; // historial + la pregunta nueva como último turno
  tools: AiTool[];
  ctx: ToolCtx;
  provider?: Provider;
  model?: string; // override del modelo (anthropic); si falta, el default de cada backend
  maxTokens?: number; // default 1200
  maxSteps?: number;
  promptCache?: boolean; // anthropic: cache_control en system estable + última tool
  /** Esfuerzo en modelos de nueva generación (Haiku 5.5…). Por defecto «low». */
  effort?: "low" | "medium" | "high";
}
export interface AgentResult {
  answer: string;
  usedTools: string[];
  provider: Provider;
  // Tokens acumulados de TODAS las llamadas del loop (solo anthropic los reporta).
  usage?: { inputTokens: number; outputTokens: number; cacheReadInputTokens: number; cacheCreationInputTokens: number };
}

const PROVIDER_LABEL: Record<Provider, string> = { openai: "ChatGPT (OpenAI)", ollama: "Local (Ollama)", anthropic: "Claude" };
export const providerLabel = (p: Provider) => PROVIDER_LABEL[p];

export function resolveProvider(override?: string): Provider {
  const p = (override || settingSync("ai.assistant.provider") || "").toLowerCase();
  if (p === "openai" || p === "ollama" || p === "anthropic") return p;
  if (settingSync("ai.key.openai")) return "openai";
  if (settingSync("ai.key.anthropic")) return "anthropic";
  return "ollama";
}

/** ¿Está utilizable el proveedor? (clave presente / Ollama configurado) */
export function providerAvailable(p: Provider): { ok: boolean; reason?: string } {
  if (p === "openai") return settingSync("ai.key.openai") ? { ok: true } : { ok: false, reason: "falta OPENAI_API_KEY" };
  if (p === "anthropic") return settingSync("ai.key.anthropic") ? { ok: true } : { ok: false, reason: "falta ANTHROPIC_API_KEY" };
  return { ok: true }; // ollama: se asume localhost:11434 salvo OLLAMA_BASE_URL
}

/** Proveedores disponibles ahora mismo (para el selector de la UI). */
export function availableProviders(): { id: Provider; label: string; ready: boolean }[] {
  return (["openai", "ollama", "anthropic"] as Provider[]).map((id) => ({ id, label: PROVIDER_LABEL[id], ready: providerAvailable(id).ok }));
}

async function execTool(tools: AiTool[], name: string, rawArgs: unknown, ctx: AgentInput["ctx"]): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return JSON.stringify({ error: "herramienta desconocida" });
  let args: Record<string, unknown> = {};
  try {
    args = typeof rawArgs === "string" ? JSON.parse(rawArgs || "{}") : (rawArgs as Record<string, unknown>) || {};
  } catch { args = {}; }
  try {
    return JSON.stringify(await tool.run(args, ctx));
  } catch (err) {
    return JSON.stringify({ error: String(err) });
  }
}

// -------- OpenAI / Ollama (formato OpenAI) --------
async function runOpenAICompatible(provider: Provider, input: AgentInput): Promise<AgentResult> {
  const { default: OpenAI } = await import("openai");
  const isOllama = provider === "ollama";
  const client = new OpenAI({
    apiKey: isOllama ? "ollama" : settingSync("ai.key.openai"),
    baseURL: isOllama ? `${process.env.OLLAMA_BASE_URL || "http://localhost:11434"}/v1` : undefined,
  });
  const model = isOllama
    ? process.env.OLLAMA_MODEL || "qwen2.5:7b"
    : process.env.OPENAI_MODEL || "gpt-4o-mini";

  const oaiTools = input.tools.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  // Sin caché de prompt en este path: el bloque volátil se concatena y ya.
  const systemFull = input.volatileSystem ? `${input.system}\n\n${input.volatileSystem}` : input.system;
  const msgs: unknown[] = [{ role: "system", content: systemFull }, ...input.messages.map((m) => ({ role: m.role, content: m.content }))];
  const usedTools: string[] = [];
  const maxSteps = input.maxSteps ?? 6;

  for (let step = 0; step < maxSteps; step++) {
    const res = await client.chat.completions.create({ model, messages: msgs as never, tools: oaiTools as never, tool_choice: "auto", max_tokens: input.maxTokens ?? 1200 });
    const m = res.choices[0]?.message;
    if (m?.tool_calls?.length) {
      msgs.push(m);
      for (const tc of m.tool_calls) {
        if (tc.type !== "function") continue;
        usedTools.push(tc.function.name);
        const out = await execTool(input.tools, tc.function.name, tc.function.arguments, input.ctx);
        msgs.push({ role: "tool", tool_call_id: tc.id, content: out });
      }
      continue;
    }
    return { answer: (m?.content || "").trim() || "No he sabido responder. ¿Lo reformulas?", usedTools: [...new Set(usedTools)], provider };
  }
  return { answer: "La consulta era demasiado compleja. Sé más concreto.", usedTools: [...new Set(usedTools)], provider };
}

// -------- Anthropic (Claude) --------

/** Modelos que aceptan `output_config.effort` y piensan por defecto. Haiku 4.5
 * y anteriores, no. Con ellos el prompt caching baja de 4096 a 512 tokens
 * mínimos: el prefijo fijo del bot (tools + system) por fin se cachea. */
export function isNewGenModel(model: string): boolean {
  return /claude-(haiku|sonnet|opus)-5|claude-fable|claude-mythos/.test(model);
}
async function runAnthropic(input: AgentInput): Promise<AgentResult> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: settingSync("ai.key.anthropic") });
  const model = input.model || settingSync("ai.assistant.model") || settingSync("ai.bot.model") || "claude-haiku-4-5-20251001";
  const defs: Record<string, unknown>[] = input.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));
  // Prompt caching: breakpoint en la ÚLTIMA tool (las tools se renderizan antes
  // del system) y en el bloque system ESTABLE. Lo volátil va en un 2º bloque
  // system sin cache_control, tras el breakpoint — así el prefijo (tools +
  // system estable) se comparte entre TODAS las conversaciones del tenant.
  if (input.promptCache && defs.length) defs[defs.length - 1].cache_control = { type: "ephemeral" };
  const system = input.promptCache
    ? [
        { type: "text", text: input.system, cache_control: { type: "ephemeral" } },
        ...(input.volatileSystem ? [{ type: "text", text: input.volatileSystem }] : []),
      ]
    : input.volatileSystem
      ? `${input.system}\n\n${input.volatileSystem}`
      : input.system;
  const messages: unknown[] = input.messages.map((m) => ({ role: m.role, content: m.content }));
  const usedTools: string[] = [];
  const maxSteps = input.maxSteps ?? 6;
  const usage = { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
  const addUsage = (u: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } | undefined) => {
    if (!u) return;
    usage.inputTokens += u.input_tokens ?? 0;
    usage.outputTokens += u.output_tokens ?? 0;
    usage.cacheReadInputTokens += u.cache_read_input_tokens ?? 0;
    usage.cacheCreationInputTokens += u.cache_creation_input_tokens ?? 0;
  };

  // Modelos de nueva generación (Haiku 5.5, Sonnet/Opus 5.x, Fable): piensan
  // por defecto y el razonamiento cuenta en max_tokens. Para un recepcionista
  // basta esfuerzo "low", y se da margen para que el razonamiento no se coma
  // la respuesta. Haiku 4.5 no admite `effort` (daría 400), por eso va aparte.
  const newGen = isNewGenModel(model);
  const maxTokens = newGen ? Math.max(input.maxTokens ?? 1200, 2000) : (input.maxTokens ?? 1200);

  for (let step = 0; step < maxSteps; step++) {
    const res = await client.messages.create({
      model,
      max_tokens: maxTokens,
      system: system as never,
      tools: defs as never,
      messages: messages as never,
      ...(newGen ? { output_config: { effort: input.effort ?? "low" } } : {}),
    } as never) as import("@anthropic-ai/sdk").default.Message;
    addUsage(res.usage);
    // Negativa del modelo o respuesta cortada sin texto: error para que quien
    // llama degrade (el bot pasa a reglas) en vez de mandar "no he sabido".
    if ((res.stop_reason as string) === "refusal") throw new Error("anthropic: refusal");
    if (res.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: res.content });
      const results: unknown[] = [];
      for (const block of res.content) {
        if (block.type === "tool_use") {
          usedTools.push(block.name);
          const out = await execTool(input.tools, block.name, block.input, input.ctx);
          results.push({ type: "tool_result", tool_use_id: block.id, content: out });
        }
      }
      messages.push({ role: "user", content: results });
      continue;
    }
    const text = res.content.filter((b) => b.type === "text").map((b) => ("text" in b ? b.text : "")).join("\n").trim();
    if (!text && res.stop_reason === "max_tokens") throw new Error("anthropic: max_tokens sin respuesta");
    return { answer: text || "No he sabido responder. ¿Lo reformulas?", usedTools: [...new Set(usedTools)], provider: "anthropic", usage };
  }
  return { answer: "La consulta era demasiado compleja. Sé más concreto.", usedTools: [...new Set(usedTools)], provider: "anthropic", usage };
}

export async function runAgent(input: AgentInput): Promise<AgentResult> {
  const provider = resolveProvider(input.provider);
  if (provider === "anthropic") return runAnthropic(input);
  return runOpenAICompatible(provider, input);
}
