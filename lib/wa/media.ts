import "server-only";
import { prisma } from "../db";
import { decryptSecret } from "../crypto";

/** Tope de descarga: una nota de voz de varios minutos ronda 1–2 MB. */
const MAX_MEDIA_BYTES = 16 * 1024 * 1024;

/**
 * Descarga un fichero recibido por WhatsApp (nota de voz, foto...) con el
 * token de la barbería. Meta da primero una URL temporal y luego el binario,
 * ambos con el mismo Bearer. Devuelve null si la barbería no tiene
 * credenciales (entorno de pruebas) o el fichero es demasiado grande.
 */
export async function downloadMetaMedia(tenantId: string, mediaId: string): Promise<{ data: Buffer; mime: string } | null> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waAccessToken: true } });
  const token = decryptSecret(tenant?.waAccessToken);
  if (!token) return null;
  const auth = { Authorization: `Bearer ${token}` };

  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}`, { headers: auth, signal: AbortSignal.timeout(15_000) });
  if (!metaRes.ok) throw new Error(`Meta media lookup failed (${metaRes.status})`);
  const meta = (await metaRes.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!meta.url) throw new Error("Meta media lookup: sin url");
  if (meta.file_size && meta.file_size > MAX_MEDIA_BYTES) return null;

  const fileRes = await fetch(meta.url, { headers: auth, signal: AbortSignal.timeout(30_000) });
  if (!fileRes.ok) throw new Error(`Meta media download failed (${fileRes.status})`);
  const data = Buffer.from(await fileRes.arrayBuffer());
  if (data.length > MAX_MEDIA_BYTES) return null;
  return { data, mime: meta.mime_type || fileRes.headers.get("content-type") || "application/octet-stream" };
}
