import "server-only";
import { settingSync } from "../settings";

/** Hay clave de OpenAI (panel de admin o entorno): se pueden transcribir audios. */
export function transcriptionReady(): boolean {
  return !!settingSync("ai.key.openai");
}

function extFor(mime: string): string {
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("amr")) return "amr";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("webm")) return "webm";
  return "ogg"; // las notas de voz de WhatsApp son audio/ogg (opus)
}

/**
 * Transcribe una nota de voz en español con la API de OpenAI. Devuelve null
 * si no hay clave o el audio sale vacío; lanza ante un error real de la API
 * (el llamador responde entonces pidiendo el mensaje por escrito).
 */
export async function transcribeAudio(data: Buffer, mime: string): Promise<string | null> {
  const key = settingSync("ai.key.openai");
  if (!key) return null;
  const model = settingSync("ai.transcribe.model") || "gpt-4o-mini-transcribe";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(data)], { type: mime || "audio/ogg" }), `nota.${extFor(mime)}`);
  form.append("model", model);
  form.append("language", "es");
  form.append("response_format", "json");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(`transcripción fallida (${res.status}): ${err.slice(0, 300)}`);
  }
  const json = (await res.json()) as { text?: string };
  const text = (json.text || "").trim();
  return text || null;
}
