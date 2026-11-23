// Traduce un mensaje entrante de la Cloud API de Meta a texto plano, para que
// el bot (que solo entiende texto) pueda reaccionar a respuestas interactivas
// (botones/listas) igual que a un mensaje escrito. No importa "server-only":
// es una función pura, testeable fuera del runtime de Next.
interface MetaMediaRef { id?: string; mime_type?: string; voice?: boolean }

export interface MetaIncomingMessage {
  id?: string;
  from: string;
  type: string;
  text?: { body?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string };
  };
  /** Pulsación de un botón de respuesta rápida de una PLANTILLA (distinto de «interactive»). */
  button?: { text?: string; payload?: string };
  audio?: MetaMediaRef;
  image?: MetaMediaRef & { caption?: string };
  video?: MetaMediaRef & { caption?: string };
  document?: MetaMediaRef & { caption?: string; filename?: string };
}

export function extractIncomingText(m: MetaIncomingMessage): string | null {
  if (m.type === "text") {
    const body = m.text?.body;
    return body && body.trim() ? body : null;
  }
  if (m.type === "interactive") {
    const title = m.interactive?.button_reply?.title || m.interactive?.list_reply?.title;
    return title || null;
  }
  if (m.type === "button") {
    const t = (m.button?.text || m.button?.payload || "").trim();
    if (!t) return null;
    // Botones del recordatorio: se traducen a una frase inequívoca para Ruby.
    if (/^confirm/i.test(t)) return "Sí, confirmo mi cita";
    if (/no puedo/i.test(t)) return "No puedo ir, cancela mi cita";
    return t;
  }
  return null; // multimedia: ver extractIncomingMedia. Stickers, reacciones, ubicación...: se ignoran.
}

export type IncomingMediaKind = "audio" | "image" | "video" | "document";

export interface IncomingMedia {
  kind: IncomingMediaKind;
  /** ID del fichero en Meta (se descarga con el token de la barbería). */
  id: string;
  mime: string;
  /** Pie de foto/vídeo/documento, si el cliente escribió uno. */
  caption: string;
}

/**
 * Multimedia que merece respuesta. Antes una nota de voz se descartaba en
 * silencio y el cliente se quedaba sin contestar; en España es la forma
 * habitual de escribir a la barbería.
 */
export function extractIncomingMedia(m: MetaIncomingMessage): IncomingMedia | null {
  const kinds: IncomingMediaKind[] = ["audio", "image", "video", "document"];
  if (!kinds.includes(m.type as IncomingMediaKind)) return null;
  const kind = m.type as IncomingMediaKind;
  const ref = m[kind] as (MetaMediaRef & { caption?: string }) | undefined;
  if (!ref?.id) return null;
  return { kind, id: ref.id, mime: ref.mime_type || "", caption: (ref.caption || "").trim() };
}
