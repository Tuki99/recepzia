// Demo por sector del número de pruebas de Recepzia (632 275 202).
// Funciones PURAS (sin BD): qué sector pide el mensaje, el menú y los textos.
// El enrutado con BD está en lib/bot/demo-router.ts.
//
// Contrato con la web (no cambiar sin avisar a la sesión de la web): los
// botones abren WhatsApp con el texto
//   «Hola, quiero probar la demo para mi <etiqueta del sector> [<slug>]»
// donde <slug> es una clave de VERTICALS (lib/vertical.ts).
import { VERTICALS, assistantNameFor } from "./vertical";

/** Negocio «Recepzia», dueño del número principal (632) y hub de la demo. */
export const RECEPZIA_HUB_SLUG = "recepzia";

/** Prefijo de los negocios ficticios de la demo: `demo-dental`, `demo-taller`… */
export const DEMO_SLUG_PREFIX = "demo-";

/** Orden del menú: belleza, salud, animales, otros y «otro». */
export const DEMO_SECTORS = [
  "barberia", "peluqueria", "estetica", "unas", "cejas",
  "dental", "fisio", "podologia", "clinica",
  "veterinaria", "peluqueria_canina",
  "tatuaje", "taller",
  "otro",
] as const;

export type DemoSector = (typeof DEMO_SECTORS)[number];

export function isDemoSector(s: string | null | undefined): s is DemoSector {
  return !!s && (DEMO_SECTORS as readonly string[]).includes(s);
}

export function demoSlugFor(sector: DemoSector): string {
  return DEMO_SLUG_PREFIX + sector;
}

/** ¿Es uno de los negocios ficticios de la demo? (no el que tiene el número). */
export function isDemoSlug(slug: string | null | undefined): boolean {
  if (!slug || !slug.startsWith(DEMO_SLUG_PREFIX)) return false;
  return isDemoSector(slug.slice(DEMO_SLUG_PREFIX.length));
}

function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

export type DemoTag = { kind: "none" } | { kind: "known"; sector: DemoSector } | { kind: "unknown"; tag: string };

/**
 * Busca la etiqueta `[slug]` del mensaje de la web. Se mira la ÚLTIMA etiqueta
 * entre corchetes (el formato la pone al final). Un slug que no está en la
 * lista da «unknown»: el bot pregunta el sector en vez de adivinar.
 */
export function parseDemoTag(text: string): DemoTag {
  const all = [...text.matchAll(/\[\s*([A-Za-z_-]{1,40})\s*\]/g)];
  if (!all.length) return { kind: "none" };
  const tag = all[all.length - 1][1].toLowerCase().replace(/-/g, "_");
  return isDemoSector(tag) ? { kind: "known", sector: tag } : { kind: "unknown", tag };
}

/** El texto sin la etiqueta `[slug]`, para que la recepcionista no la vea. */
export function stripDemoTag(text: string): string {
  return text.replace(/\s*\[\s*[A-Za-z_-]{1,40}\s*\]\s*/g, " ").replace(/\s+/g, " ").trim();
}

/** «cambiar de sector», «otro sector», «cambiar de negocio», «menú demo». */
export function isSwitchRequest(text: string): boolean {
  const t = norm(text);
  return /\b(cambia(r|me)? (de |el )?(sector|negocio|demo)|otro sector|otra demo|menu (de la )?demo|elegir sector|ver sectores)\b/.test(t);
}

// Palabras con las que alguien contesta al menú en vez del número. El orden
// importa: «peluquería canina» antes que «peluquería», «clínica dental» antes
// que «clínica», «clínica veterinaria» antes que «clínica».
const KEYWORDS: [RegExp, DemoSector][] = [
  [/\b(canin\w*|perr\w*|groom\w*)\b/, "peluqueria_canina"],
  [/\b(veterinari\w*|vet|mascotas?|animal(es)?|gat[oa]s?)\b/, "veterinaria"],
  [/\b(dental\w*|dentista\w*|odontolog\w*|dientes?|muelas?)\b/, "dental"],
  [/\b(fisio\w*|osteopat\w*|masaj\w*)\b/, "fisio"],
  [/\b(podolog\w*|pies?)\b/, "podologia"],
  [/\b(barber\w*)\b/, "barberia"],
  [/\b(peluquer\w*|pelu|estilista\w*)\b/, "peluqueria"],
  [/\b(unas|manicura\w*|nails?)\b/, "unas"],
  [/\b(cejas|pestanas|lifting|microblading)\b/, "cejas"],
  [/\b(estetica|esteticista\w*|depilacion\w*|facial\w*)\b/, "estetica"],
  [/\b(tatu\w*|tattoo\w*|piercing\w*)\b/, "tatuaje"],
  [/\b(taller\w*|mecanic\w*|coches?|itv|neumatic\w*)\b/, "taller"],
  [/\b(clinica\w*|consulta|medic[oa]s?|psicolog\w*|nutricion\w*)\b/, "clinica"],
  [/\b(otro|otra cosa|ninguno|academia|autoescuela)\b/, "otro"],
];

/** Respuesta al menú: el número (1-14) o una palabra del sector. */
export function sectorFromReply(text: string): DemoSector | null {
  const t = norm(text);
  const num = t.match(/^\s*(\d{1,2})\s*[.)-]?\s*$/) ?? t.match(/^\s*(?:el |la |opcion |numero )?(\d{1,2})\b/);
  if (num) {
    const n = Number(num[1]);
    return n >= 1 && n <= DEMO_SECTORS.length ? DEMO_SECTORS[n - 1] : null;
  }
  for (const [rx, sector] of KEYWORDS) if (rx.test(t)) return sector;
  return null;
}

/** Etiqueta del sector para el menú, en minúsculas («clínica dental»). */
export function demoSectorLabel(sector: DemoSector): string {
  return sector === "otro" ? "otro negocio con citas" : VERTICALS[sector].label.toLowerCase();
}

/**
 * Primer mensaje de la demo cuando no sabemos el sector. Lleva delante el aviso
 * de que es una IA (Reglamento de IA, art. 50), como cualquier primer mensaje.
 */
export function demoMenuText(opts: { unknownTag?: boolean; again?: boolean; head?: string } = {}): string {
  const lines = DEMO_SECTORS.map((s, i) => `${i + 1}. ${VERTICALS[s].emoji} ${cap(demoSectorLabel(s))} (${assistantNameFor(s)})`);
  const head = opts.head
    ? opts.head
    : opts.again
    ? "Vale, cambiamos de sector 🔄"
    : opts.unknownTag
      ? "¡Hola! 👋 Esta es la demo de *Recepzia*. No reconozco el sector del enlace, así que te pregunto:"
      : "¡Hola! 👋 Esta es la demo de *Recepzia*, la recepcionista por WhatsApp para negocios con cita.";
  return `${head}\n\n¿Para qué tipo de negocio quieres probarla?\n\n${lines.join("\n")}\n\nResponde con el número o el nombre del sector. Cuando quieras probar otro, escribe *cambiar de sector*.`;
}

/**
 * Lo que se le pasa a la recepcionista. El texto de los botones de la web
 * («Hola, quiero probar la demo para mi…») habla con Recepzia, no con el
 * negocio: a la recepcionista le llega un «Hola» y se presenta. Si el cliente
 * escribió otra cosa con la etiqueta, le llega su texto sin la etiqueta.
 */
export function clientTextFromDemoMessage(text: string): string {
  const t = stripDemoTag(text);
  if (!t || /\bprobar (la |una |vuestra )?demo\b/i.test(t)) return "Hola";
  return t;
}

/** Explicación al entrar en un sector: quién atiende y qué papel hace el cliente. */
export function demoIntroText(sector: DemoSector, businessName: string): string {
  const role =
    sector === "dental" || sector === "fisio" || sector === "podologia" || sector === "clinica" ? "un paciente"
    : sector === "veterinaria" || sector === "peluqueria_canina" ? "el dueño de una mascota"
    : sector === "taller" ? "alguien que trae su coche"
    : "un cliente";
  return (
    `👉 Ahora te atiende *${assistantNameFor(sector)}*, recepcionista de *${businessName}*, un negocio inventado para la demo.\n` +
    `Escríbele como si fueras ${role}: pide cita, pregunta precios o cambia una cita. Para probar otro sector, escribe *cambiar de sector*.`
  );
}

/** Respuesta al menú que no se ha entendido. */
export function demoMenuRetryText(): string {
  return `No te he entendido 🙈 Responde con un número del 1 al ${DEMO_SECTORS.length}, o con el sector (por ejemplo, *dental* o *taller*).`;
}

/** Aviso de IA de la demo (el primer mensaje del número, antes del menú). */
export function demoAiNotice(privacyUrl: string): string {
  return (
    "ℹ️ Estás hablando con una *demo* de Recepzia: un asistente virtual con inteligencia artificial. " +
    "Los negocios, servicios, precios y profesionales de la demo son inventados. " +
    `Tus mensajes los trata Soluciones Internet S.L. solo para enseñarte el producto. Más info: ${privacyUrl}`
  );
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
