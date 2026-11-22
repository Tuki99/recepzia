// Recuperación de contraseña sin tabla nueva: token HMAC de un solo uso.
// Payload: { sub, tv (tokenVersion actual), exp }. Al completar el reset se
// incrementa tokenVersion → cualquier token emitido antes queda inválido
// (un solo uso de facto, y también invalida tokens si el usuario ya entró
// y cambió la contraseña por otra vía).
import crypto from "node:crypto";
import { prisma } from "./db";
import { hashPassword } from "./auth";
import { logAudit } from "./audit";

const TTL_MS = 30 * 60_000; // 30 min

function secret(): string {
  const s = process.env.AUTH_SECRET || "";
  if (!s && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET requerido");
  return s || "dev-secret";
}

function sign(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

export function makeRecoveryToken(user: { id: string; tokenVersion: number }): string {
  const payload = Buffer.from(JSON.stringify({ sub: user.id, tv: user.tokenVersion, exp: Date.now() + TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Valida firma, caducidad y vigencia (tokenVersion). Devuelve el userId o null. */
export async function verifyRecoveryToken(token: string): Promise<string | null> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  let data: { sub: string; tv: number; exp: number };
  try { data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { return null; }
  if (!data.sub || typeof data.tv !== "number" || Date.now() > data.exp) return null;
  const user = await prisma.user.findUnique({ where: { id: data.sub }, select: { tokenVersion: true, active: true } });
  if (!user || !user.active || user.tokenVersion !== data.tv) return null; // ya usado o revocado
  return data.sub;
}

/** Completa la recuperación: valida token, fija la nueva contraseña y revoca sesiones. */
export async function completeRecovery(token: string, next: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (next.length < 10) return { ok: false, error: "La contraseña debe tener al menos 10 caracteres" };
  if (next.length > 72) return { ok: false, error: "Máximo 72 caracteres" };
  const userId = await verifyRecoveryToken(token);
  if (!userId) return { ok: false, error: "El enlace no es válido o ha caducado. Pide uno nuevo." };
  const passwordHash = await hashPassword(next);
  const user = await prisma.user.update({ where: { id: userId }, data: { passwordHash, tokenVersion: { increment: 1 } } });
  await logAudit({ tenantId: user.tenantId, actor: user.email, action: "user.password_recovered", entity: "user", entityId: userId, summary: "Contraseña restablecida por enlace de recuperación" }).catch(() => {});
  return { ok: true };
}
