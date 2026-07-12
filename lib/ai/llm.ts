// Ruby — capa de IA conmutable. Un mismo agente con tool-calling sobre 3 backends:
//  · openai    → API de ChatGPT (cloud)
//  · ollama    → modelo local en el server (API compatible con OpenAI)
//  · anthropic → Claude (cloud)
// Se elige con LLM_PROVIDER o por petición. Las herramientas son las mismas.
import "server-only";
import type { AiTool, ToolCtx } from "./tools";

export type Provider = "openai" | "ollama" | "anthropic";

export interface AgentTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AgentInput {
  system: string;
  messages: AgentTurn[]; // historial + la pregunta nueva como último turno
  tools: AiTool[];
  ctx: ToolCtx;
  provider?: Provider;
  maxSteps?: number;
}
export interface AgentResult {
  answer: string;
  usedTools: string[];
  provider: Provider;
}

const PROVIDER_LABEL: Record<Provider, string> = { openai: "ChatGPT (OpenAI)", ollama: "Local (Ollama)", anthropic: "Claude" };
export const providerLabel = (p: Provider) => PROVIDER_LABEL[p];

export function resolveProvider(override?: string): Provider {
  const p = (override || process.env.LLM_PROVIDER || "").toLowerCase();
  if (p === "openai" || p === "ollama" || p === "anthropic") return p;
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "ollama";
}

/** ¿Está utilizable el proveedor? (clave presente / Ollama configurado) */
export function providerAvailable(p: Provider): { ok: boolean; reason?: string } {
  if (p === "openai") return process.env.OPENAI_API_KEY ? { ok: true } : { ok: false, reason: "falta OPENAI_API_KEY" };
  if (p === "anthropic") return process.env.ANTHROPIC_API_KEY ? { ok: true } : { ok: false, reason: "falta ANTHROPIC_API_KEY" };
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
    apiKey: isOllama ? "ollama" : process.env.OPENAI_API_KEY,
    baseURL: isOllama ? `${process.env.OLLAMA_BASE_URL || "http://localhost:11434"}/v1` : undefined,
  });
  const model = isOllama
    ? process.env.OLLAMA_MODEL || "qwen2.5:7b"
    : process.env.OPENAI_MODEL || "gpt-4o-mini";

  const oaiTools = input.tools.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.input_schema } }));
  const msgs: unknown[] = [{ role: "system", content: input.system }, ...input.messages.map((m) => ({ role: m.role, content: m.content }))];
  const usedTools: string[] = [];
  const maxSteps = input.maxSteps ?? 6;

  for (let step = 0; step < maxSteps; step++) {
    const res = await client.chat.completions.create({ model, messages: msgs as never, tools: oaiTools as never, tool_choice: "auto", max_tokens: 1200 });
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
async function runAnthropic(input: AgentInput): Promise<AgentResult> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const model = process.env.RUBY_ASSISTANT_MODEL || process.env.RUBY_BOT_MODEL || "claude-haiku-4-5-20251001";
  const defs = input.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema }));
  const messages: unknown[] = input.messages.map((m) => ({ role: m.role, content: m.content }));
  const usedTools: string[] = [];
  const maxSteps = input.maxSteps ?? 6;

  for (let step = 0; step < maxSteps; step++) {
    const res = await client.messages.create({ model, max_tokens: 1200, system: input.system, tools: defs as never, messages: messages as never });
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
    return { answer: text || "No he sabido responder. ¿Lo reformulas?", usedTools: [...new Set(usedTools)], provider: "anthropic" };
  }
  return { answer: "La consulta era demasiado compleja. Sé más concreto.", usedTools: [...new Set(usedTools)], provider: "anthropic" };
}

export async function runAgent(input: AgentInput): Promise<AgentResult> {
  const provider = resolveProvider(input.provider);
  if (provider === "anthropic") return runAnthropic(input);
  return runOpenAICompatible(provider, input);
}
