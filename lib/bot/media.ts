import "server-only";
import { tenantDb } from "../tenant-db";
import { recordIncoming, sendWa } from "../wa/send";
import { normalizePhone } from "../phone";
import { handleIncomingMessage } from "./engine";
import type { IncomingMedia } from "../wa/parseIncoming";

/** Prefijo con el que llega al bot (y se ve en Conversaciones) una nota de voz transcrita. */
export const VOICE_PREFIX = "🎤 ";

const LABELS: Record<IncomingMedia["kind"], string> = {
  audio: "🎤 Nota de voz",
  image: "📷 Foto",
  video: "🎬 Vídeo",
  document: "📄 Documento",
};

/** No repetir la respuesta automática si el cliente manda varias fotos seguidas. */
const FALLBACK_COOLDOWN_MS = 10 * 60_000;

export type Transcriber = (tenantId: string, media: IncomingMedia) => Promise<string | null>;

/** Transcriptor real: descarga el audio de Meta y lo pasa a texto. */
export const defaultTranscriber: Transcriber = async (tenantId, media) => {
  const { transcriptionReady, transcribeAudio } = await import("../ai/transcribe");
  if (!transcriptionReady()) return null;
  const { downloadMetaMedia } = await import("../wa/media");
  const file = await downloadMetaMedia(tenantId, media.id);
  if (!file) return null;
  return transcribeAudio(file.data, file.mime || media.mime);
};

function fallbackText(kind: IncomingMedia["kind"]): string {
  if (kind === "audio") return "Perdona, ahora mismo no puedo escuchar audios 🙏 ¿Me lo escribes y te ayudo enseguida?";
  return "¡Gracias! Solo puedo leer mensajes de texto 🙏 Si quieres pedir o cambiar una cita, escríbemelo y te ayudo.";
}

/**
 * Mensaje multimedia entrante. Nota de voz: se transcribe y sigue el mismo
 * camino que un texto (con el prefijo 🎤 para que se vea en Conversaciones).
 * Si no se puede transcribir, o es una foto/vídeo/documento: se registra en
 * la conversación y se responde pidiendo el mensaje por escrito, salvo que el
 * dueño haya pausado el bot en ese chat o el cliente esté bloqueado.
 */
export async function handleIncomingMedia(
  tenantId: string,
  rawPhone: string,
  media: IncomingMedia,
  opts: { waMessageId?: string; transcribe?: Transcriber } = {}
): Promise<{ replies: string[]; transcript: string | null }> {
  if (media.kind === "audio") {
    const transcribe = opts.transcribe ?? defaultTranscriber;
    const transcript = await transcribe(tenantId, media).catch((e) => {
      console.error(`media: fallo transcribiendo nota de voz (tenant ${tenantId})`, e);
      return null;
    });
    if (transcript) {
      const res = await handleIncomingMessage(tenantId, rawPhone, VOICE_PREFIX + transcript, { waMessageId: opts.waMessageId });
      return { ...res, transcript };
    }
  }
  // Foto/vídeo con pie de texto: el texto es lo que importa ("¿me hacéis esto?").
  if (media.kind !== "audio" && media.caption) {
    const res = await handleIncomingMessage(tenantId, rawPhone, `${LABELS[media.kind]}: ${media.caption}`, { waMessageId: opts.waMessageId });
    return { ...res, transcript: null };
  }

  const phone = normalizePhone(rawPhone);
  const conv = await recordIncoming(tenantId, phone, LABELS[media.kind], null, opts.waMessageId);
  if (!conv) return { replies: [], transcript: null }; // reintento de Meta del mismo mensaje
  const db = tenantDb(tenantId);
  const fresh = await db.waConversation.findFirst({ where: { id: conv.id }, select: { botPaused: true, clientId: true } });
  if (fresh?.botPaused) return { replies: [], transcript: null };
  const client = fresh?.clientId
    ? await db.client.findFirst({ where: { id: fresh.clientId }, select: { id: true, blocked: true } })
    : await db.client.findFirst({ where: { phone }, select: { id: true, blocked: true } });
  if (client?.blocked) return { replies: [], transcript: null };

  const recent = await db.waMessage.findFirst({
    where: { conversationId: conv.id, direction: "out", meta: { contains: "mediaFallback" }, createdAt: { gte: new Date(Date.now() - FALLBACK_COOLDOWN_MS) } },
    select: { id: true },
  });
  if (recent) return { replies: [], transcript: null };

  const msg = fallbackText(media.kind);
  try {
    await sendWa(tenantId, phone, msg, { clientId: client?.id, meta: { mediaFallback: media.kind } });
  } catch (e) {
    console.error(`media: fallo respondiendo a ${media.kind} (tenant ${tenantId})`, e);
  }
  return { replies: [msg], transcript: null };
}
