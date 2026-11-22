// Ruby — genera copy de venta personalizado por lead (ángulo + DM + guion + objeción).
// Sin "server-only": se usa tanto desde server actions como desde el script de import.
import { VERTICAL_LABEL } from "../constants";

export type Provider = "openai" | "ollama" | "anthropic";

export interface LeadForCopy {
  businessName: string;
  vertical: string;
  zone: string;
  city: string;
  hasOnlineBooking: boolean;
  bookingSystem: string;
  igActive: boolean;
  igFollowers: number | null;
  googleReviews: number | null;
  googleRating: number | null;
  sizeEstimate: number | null;
  tier: string;
}

export interface LeadCopy {
  pitchAngle: string;
  dmOpener: string;
  callScript: string;
  objection: string;
  emailSubject: string;
  emailBody: string;
}

function resolveProvider(override?: string): Provider {
  const p = (override || process.env.LLM_PROVIDER || "").toLowerCase();
  if (p === "openai" || p === "ollama" || p === "anthropic") return p;
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "ollama";
}

function providerReason(p: Provider): string | null {
  if (p === "openai") return process.env.OPENAI_API_KEY ? null : "falta OPENAI_API_KEY";
  if (p === "anthropic") return process.env.ANTHROPIC_API_KEY ? null : "falta ANTHROPIC_API_KEY";
  return null; // ollama: se asume local
}

const SYSTEM =
  `Eres un SDR experto en venta local B2B para Recepzia, una recepcionista con IA que ` +
  `contesta el WhatsApp de negocios de cita 24/7: coge reservas sola y, cuando alguien ` +
  `cancela, ofrece el hueco al siguiente de la lista de espera. Escribe en español de ` +
  `España, tono cercano, directo y honesto. NUNCA inventes datos ni cifras que no estén ` +
  `en el lead. Conecta el dolor real del negocio con el valor de Ruby. Devuelve SOLO un ` +
  `objeto JSON válido, sin texto alrededor. Usa SIEMPRE el nombre exacto de marca «Recepzia» (nunca «Recepción» ni otras variantes).`;

function userPrompt(l: LeadForCopy): string {
  const v = VERTICAL_LABEL[l.vertical] || l.vertical || "negocio";
  return [
    `Lead: ${l.businessName} · sector ${v} · zona ${l.zone || l.city}`,
    `reserva_online=${l.hasOnlineBooking} (${l.bookingSystem || "ninguna"})`,
    `IG_activo=${l.igActive} seguidores=${l.igFollowers ?? "?"}`,
    `reseñas_google=${l.googleReviews ?? "?"} (rating ${l.googleRating ?? "?"})`,
    `tamaño≈${l.sizeEstimate ?? "?"} · tier=${l.tier}`,
    ``,
    `Devuelve SOLO este JSON:`,
    `{"pitchAngle":"1-2 frases: por qué Ruby le encaja, usando SUS señales concretas",` +
      `"dmOpener":"mensaje de DM/WhatsApp <=320 caracteres, personalizado, te presentas como Recepzia, ofreces valor y cierras con '¿te lo enseño en 2 min?'. Sin spam.",` +
      `"callScript":"guion de 20-30s para visita/llamada: apertura + dolor + valor + pregunta de cierre",` +
      `"objection":"la objeción más probable de este negocio + respuesta breve",` +
      `"emailSubject":"asunto de email corto y concreto (máx 60 car.), sin clickbait",` +
      `"emailBody":"email de captación de 4-6 frases: saludo personalizado, el dolor concreto del negocio, qué hace Recepzia por él, una prueba/oferta y un CTA claro. NO incluyas firma ni despedida con datos de contacto (la firma se añade aparte automáticamente). Tono cercano y profesional."}`,
    `Reglas: si reserva_online=false, úsalo de gancho ("lleváis las reservas a mano por WhatsApp/DM…"). ` +
      `Si tier=A, incluye en dmOpener el "programa fundador" (1 mes gratis para el primer negocio de Zaragoza ` +
      `a cambio de su opinión). No prometas funciones que Ruby no tenga.`,
  ].join("\n");
}

function parseCopy(text: string): LeadCopy {
  let t = (text || "").trim();
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  t = t.replace(/,\s*([}\]])/g, "$1"); // tolera comas finales
  const o = JSON.parse(t) as Partial<LeadCopy>;
  return {
    pitchAngle: String(o.pitchAngle || ""),
    dmOpener: String(o.dmOpener || ""),
    callScript: String(o.callScript || ""),
    objection: String(o.objection || ""),
    emailSubject: String(o.emailSubject || ""),
    emailBody: String(o.emailBody || ""),
  };
}

async function complete(provider: Provider, system: string, user: string): Promise<string> {
  if (provider === "anthropic") {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const model = process.env.RUBY_BOT_MODEL || "claude-haiku-4-5-20251001";
    const res = await client.messages.create({
      model,
      max_tokens: 700,
      system,
      messages: [{ role: "user", content: user }],
    });
    return res.content.filter((b) => b.type === "text").map((b) => ("text" in b ? b.text : "")).join("\n");
  }
  const { default: OpenAI } = await import("openai");
  const isOllama = provider === "ollama";
  const client = new OpenAI({
    apiKey: isOllama ? "ollama" : process.env.OPENAI_API_KEY,
    baseURL: isOllama ? `${process.env.OLLAMA_BASE_URL || "http://localhost:11434"}/v1` : undefined,
  });
  const model = isOllama
    ? process.env.OLLAMA_MODEL || "qwen2.5:7b"
    : process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await client.chat.completions.create({
    model,
    max_tokens: 700,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  return res.choices[0]?.message?.content || "";
}

/** Genera el copy de venta de un lead. Lanza si el proveedor no tiene clave. */
export async function generateLeadCopy(lead: LeadForCopy, providerOverride?: string): Promise<LeadCopy> {
  const provider = resolveProvider(providerOverride);
  const reason = providerReason(provider);
  if (reason) throw new Error(`IA no disponible (${provider}): ${reason}`);
  const text = await complete(provider, SYSTEM, userPrompt(lead));
  return parseCopy(text);
}
