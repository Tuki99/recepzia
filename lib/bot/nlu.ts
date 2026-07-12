import "server-only";

export type Intent =
  | "greet"
  | "book"
  | "my_appointments"
  | "cancel"
  | "reschedule"
  | "info"
  | "affirm"
  | "negate"
  | "human"
  | "unknown";

export interface NluResult {
  intent: Intent;
  // pista de número de opción si el usuario respondió "el 2", "opción 3"…
  optionHint?: number;
}

function strip(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

// Orden importa: cancel/reschedule/my_appointments se comprueban ANTES que book,
// porque comparten la palabra "cita" y deben ganar prioridad sobre reservar.
const KW: Record<Exclude<Intent, "unknown" | "affirm" | "negate">, string[]> = {
  greet: ["hola", "buenas", "hey", "buenos dias", "buenas tardes", "buenas noches", "que tal"],
  cancel: ["cancelar", "anular", "no puedo ir", "no podre", "quitar cita", "borrar cita", "cancela"],
  reschedule: ["cambiar", "mover", "reprogramar", "otro dia", "otra hora", "aplazar"],
  my_appointments: ["mis citas", "tengo cita", "cuando tengo", "mi cita", "que dia tengo", "proxima cita", "ver mis"],
  info: ["horario", "donde estais", "direccion", "precio", "cuanto cuesta", "cuanto vale", "abris", "abierto", "cerrais", "telefono", "ubicacion"],
  human: ["persona", "humano", "hablar con alguien", "atencion al cliente", "encargado", "dueno"],
  book: ["cita", "reservar", "reserva", "quiero", "corte", "cortar", "pelo", "barba", "afeitad", "hueco", "turno", "agendar", "me gustaria", "necesito", "fade", "degradad"],
};

const AFFIRM = ["si", "sí", "vale", "ok", "okay", "perfecto", "va", "venga", "dale", "claro", "eso es", "correcto", "genial", "me vale", "lo quiero", "quiero ese"];
const NEGATE = ["no", "mejor no", "nada", "ahora no", "paso", "ninguno", "ninguna"];

/** Detección por reglas — rápida, gratis y predecible. */
export function detectIntentRules(text: string): NluResult {
  const t = strip(text);

  // ¿número suelto u "opción N" / "el N"?
  const numMatch = t.match(/(?:opcion|opcio|el|la|numero|n)?\s*(\d{1,2})\b/);
  const optionHint = numMatch ? parseInt(numMatch[1], 10) : undefined;

  if (AFFIRM.includes(t)) return { intent: "affirm", optionHint };
  if (NEGATE.includes(t)) return { intent: "negate", optionHint };

  for (const [intent, words] of Object.entries(KW) as [Intent, string[]][]) {
    if (words.some((w) => t.includes(w))) return { intent, optionHint };
  }
  if (optionHint !== undefined) return { intent: "unknown", optionHint };
  return { intent: "unknown" };
}

/**
 * Clasificación con Claude (capa LLM del bot híbrido). Solo se usa si hay
 * ANTHROPIC_API_KEY; si no, degrada a reglas. Devuelve null si falla.
 */
export async function detectIntentLLM(
  text: string,
  stateHint: string
): Promise<NluResult | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: key });
    const model = process.env.RUBY_BOT_MODEL || "claude-haiku-4-5-20251001";
    const res = await client.messages.create({
      model,
      max_tokens: 80,
      system:
        "Eres el clasificador de intención de Ruby, recepcionista de una barbería por WhatsApp. " +
        "Clasifica el mensaje del cliente en UNA intención y devuelve SOLO JSON: " +
        `{"intent":"greet|book|my_appointments|cancel|reschedule|info|affirm|negate|human|unknown","optionHint":<número o null>}. ` +
        `Estado actual del flujo: ${stateHint}.`,
      messages: [{ role: "user", content: text }],
    });
    const block = res.content.find((b) => b.type === "text");
    const raw = block && "text" in block ? block.text : "";
    const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    const parsed = JSON.parse(json);
    return { intent: parsed.intent as Intent, optionHint: parsed.optionHint ?? undefined };
  } catch {
    return null;
  }
}

/** Híbrido: reglas primero; LLM para desambiguar texto libre si está disponible. */
export async function detectIntent(text: string, stateHint = "IDLE"): Promise<NluResult> {
  const rules = detectIntentRules(text);
  // Si las reglas son confiables (no unknown sin número), úsalas.
  if (rules.intent !== "unknown") return rules;
  const llm = await detectIntentLLM(text, stateHint);
  return llm || rules;
}
