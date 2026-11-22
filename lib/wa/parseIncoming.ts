// Traduce un mensaje entrante de la Cloud API de Meta a texto plano, para que
// el bot (que solo entiende texto) pueda reaccionar a respuestas interactivas
// (botones/listas) igual que a un mensaje escrito. No importa "server-only":
// es una función pura, testeable fuera del runtime de Next.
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
  return null; // imagen/audio/documento/ubicación/etc.: no soportado, se ignora sin reventar
}
