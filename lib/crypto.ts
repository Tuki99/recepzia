// Cifrado de secretos por-tenant en BD (tokens de Meta, claves de API).
// AES-256-GCM con clave de entorno ENCRYPTION_KEY. Formato versionado:
//   enc:v1:<iv_b64>:<tag_b64>:<data_b64>
// decryptSecret acepta valores legado sin prefijo (texto plano previo a la
// migración) y los devuelve tal cual, para una transición sin cortes.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const PREFIX = "enc:v1:";

/** Clave AES de 32 bytes a partir del valor de entorno: 64 hex o passphrase (SHA-256). */
export function deriveKey(raw: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return createHash("sha256").update(raw).digest();
}

function key(): Buffer {
  const raw = process.env.ENCRYPTION_KEY || "";
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ENCRYPTION_KEY no configurada — obligatoria en producción");
    }
    // En dev/test derivamos una clave fija para no exigir setup.
    return createHash("sha256").update("ruby-dev-encryption-key").digest();
  }
  return deriveKey(raw);
}

/** Cifra un secreto no vacío. Cadena vacía se guarda vacía (sin cifrar). */
export function encryptSecret(plain: string): string {
  return encryptSecretWith(key(), plain);
}

/** Como encryptSecret pero con una clave explícita (rotación de ENCRYPTION_KEY). */
export function encryptSecretWith(k: Buffer, plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${data.toString("base64")}`;
}

/** Descifra un valor de BD. Valores legado (sin prefijo) se devuelven tal cual. */
export function decryptSecret(stored: string | null | undefined): string {
  return decryptSecretWith(key(), stored);
}

/** Como decryptSecret pero con una clave explícita. Lanza si la clave no es la buena. */
export function decryptSecretWith(k: Buffer, stored: string | null | undefined): string {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored; // legado en texto plano
  const [ivB64, tagB64, dataB64] = stored.slice(PREFIX.length).split(":");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Secreto cifrado malformado");
  const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}

/** true si el valor ya está cifrado con este esquema. */
export function isEncrypted(stored: string | null | undefined): boolean {
  return !!stored && stored.startsWith(PREFIX);
}
