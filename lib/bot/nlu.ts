import "server-only";
import { settingSync } from "../settings";
import { isNewGenModel } from "../ai/llm";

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
    // La puntuación no cambia la intención ("vale!" === "vale") pero rompía el
    // match exacto de AFFIRM/NEGATE y mandaba al LLM (o a unknown) frases claras.
    .replace(/[¡!¿?.,;:()"']/g, " ")
    .replace(/\s+/g, " ")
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

/**
 * Aceptación de una oferta de hueco — matcher generoso SOLO para ese contexto.
 * Cuando el cliente tiene una oferta pendiente ("¿quieres este hueco?"), su
 * respuesta natural es "sí quiero", "quiero ese hueco", "sí claro"… que las
 * reglas generales clasifican como `book` (por "quiero"/"hueco") o `unknown`,
 * y el bot arrancaba una reserva nueva en vez de aceptar. Aquí el contexto es
 * inequívoco, así que podemos ser generosos sin secuestrar otros flujos.
 * Cualquier negación gana siempre ("no", "ahora no", "si no puedo…" → false).
 */
export function isOfferAcceptance(text: string): boolean {
  const t = strip(text);
  if (!t) return false;
  if (NEGATE.includes(t) || /\bno\b/.test(t)) return false;
  if (AFFIRM.includes(t)) return true;
  // Empieza con palabra afirmativa: "si quiero", "si claro", "vale perfecto",
  // "ok gracias", "venga va", "si por favor"…
  if (/^(si|vale|ok|okay|claro|perfecto|genial|venga|dale|correcto|sip)\b/.test(t)) return true;
  // "quiero" referido a la oferta: "quiero ese hueco", "quiero esa hora",
  // "lo quiero" — pero NO "quiero cita" (eso es una reserva nueva).
  if (/\bquiero\b/.test(t) && /\b(ese|eso|esa|hueco|hora|ir)\b/.test(t)) return true;
  // Afirmaciones sueltas frecuentes que el match exacto no cubría.
  if (/^(me lo quedo|de acuerdo|por supuesto|adelante|hecho|estupendo|fenomenal)\b/.test(t)) return true;
  return false;
}

/**
 * Baja / alta de los mensajes automáticos (recordatorios y reseñas). Se mira
 * ANTES que el resto de intenciones: "no quiero recordatorios" contiene
 * "quiero" y las reglas generales lo tomarían por una reserva.
 */
export function detectOptOut(text: string): "out" | "in" | null {
  const t = strip(text);
  if (!t) return null;
  if (/^(baja|stop|darme de baja|dame de baja)$/.test(t)) return "out";
  if (/\b(darme de baja|no (quiero|me mandes|me envies) (mas )?(recordatorios|avisos|mensajes))\b/.test(t)) return "out";
  if (/^(alta|darme de alta|quiero recordatorios)$/.test(t)) return "in";
  return null;
}

/**
 * Extrae un nombre razonable de la respuesta a "¿a nombre de quién?". El caso
 * real que lo motivó: "A nombre de Alberto, el martes a las 17:00" quedó
 * guardado ENTERO como nombre del cliente. Devuelve null si no parece un nombre
 * (el llamante repregunta). Vive aquí (no en engine.ts) para que las tools del
 * agente IA puedan usarla sin ciclo de imports.
 */
export function cleanClientName(raw: string): string | null {
  let t = raw.trim();
  const m = t.match(/(?:a nombre de|me llamo|soy|para)\s+(.+)/i);
  if (m) t = m[1].trim();
  // Lo que venga tras una coma/punto o un día de la semana no es el nombre.
  t = t.split(/[,.;:]|\b(?:el\s+)?(?:lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo)\b/i)[0].trim();
  if (!t || /\d/.test(t) || t.split(/\s+/).length > 4) return null;
  return t.slice(0, 60);
}

/** Detección por reglas — rápida, gratis y predecible. */
export function detectIntentRules(text: string): NluResult {
  const t = strip(text);

  // ¿El mensaje ES una elección de opción? ("1", "el 2", "opción 3", "quiero el 2").
  // Antes se pescaba cualquier número embebido en la frase, y "puedo el martes
  // a las 2" seleccionaba la opción 2 en silencio → cita equivocada real.
  const numMatch = t.match(/^(?:quiero|me quedo con|dame|pon|ponme)?\s*(?:opcion|opcio|el|la|numero|n)?\s*(\d{1,2})\s*(?:por favor|porfa|porfi)?$/);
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
  const key = settingSync("ai.key.anthropic");
  if (!key) return null;
  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: key });
    const model = process.env.RUBY_BOT_MODEL || "claude-haiku-4-5-20251001";
    // En modelos nuevos el razonamiento cuenta en max_tokens: 80 no bastaría.
    const newGen = isNewGenModel(model);
    const res = await client.messages.create({
      model,
      max_tokens: newGen ? 800 : 80,
      ...(newGen ? { output_config: { effort: "low" } } : {}),
      system:
        "Eres el clasificador de intención de una recepcionista virtual de un negocio con citas por WhatsApp. " +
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
