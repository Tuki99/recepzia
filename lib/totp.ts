// Códigos de un solo uso (TOTP, RFC 6238) para la verificación en dos pasos.
// Implementación propia con node:crypto: compatible con Google Authenticator,
// Microsoft Authenticator, 1Password, etc. (SHA-1, 6 dígitos, 30 s).
import crypto from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_STEP_SEC = 30;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Secreto nuevo de 160 bits en base32 (lo que se teclea o se escanea en la app). */
export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

/** Paso de tiempo (contador) de un instante dado. */
export function totpStep(timeMs = Date.now()): number {
  return Math.floor(timeMs / 1000 / TOTP_STEP_SEC);
}

/** Código de `digits` cifras para un paso concreto. */
export function totpForStep(secretB32: string, step: number, digits = 6): string {
  const key = base32Decode(secretB32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = h[h.length - 1] & 0x0f;
  const bin = ((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export function totpAt(secretB32: string, timeMs = Date.now(), digits = 6): string {
  return totpForStep(secretB32, totpStep(timeMs), digits);
}

/**
 * Comprueba un código admitiendo ±`window` pasos (relojes desajustados).
 * Devuelve el paso que coincide (para impedir reutilizarlo) o null.
 */
export function verifyTotp(secretB32: string, code: string, timeMs = Date.now(), window = 1): number | null {
  const c = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(c) || !secretB32) return null;
  const now = totpStep(timeMs);
  for (let d = -window; d <= window; d++) {
    const expected = totpForStep(secretB32, now + d);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(c))) return now + d;
  }
  return null;
}

/** Enlace que abre directamente la app de autenticación en el móvil. */
export function otpauthUri(secretB32: string, account: string, issuer = "Recepzia"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${TOTP_STEP_SEC}`;
}
