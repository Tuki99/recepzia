// Segundo paso del inicio de sesión (código TOTP). Separado de la acción de
// servidor para poder probarlo: recibe el usuario y el código y devuelve las
// claims de sesión solo si el código es válido y no se ha usado ya.
import { prisma } from "./db";
import { decryptSecret } from "./crypto";
import { verifyTotp } from "./totp";
import type { SessionClaims } from "./jwt";

export async function needsSecondFactor(userId: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } });
  return !!u?.totpEnabledAt;
}

export async function verifySecondFactor(userId: string, code: string, now = Date.now()): Promise<{ ok: true; claims: SessionClaims } | { ok: false }> {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || !u.active || !u.totpEnabledAt) return { ok: false };
  const step = verifyTotp(decryptSecret(u.totpSecret), code, now);
  // Un código ya usado (o uno anterior) no vale dos veces.
  if (step === null || step <= u.totpLastStep) {
    await prisma.auditLog.create({ data: { tenantId: u.tenantId, actor: u.email, action: "login.2fa_failed", entity: "user", entityId: u.id, summary: "Código de verificación incorrecto" } }).catch(() => {});
    return { ok: false };
  }
  // CAS: si dos peticiones llegan con el mismo código, solo una gana.
  const claimed = await prisma.user.updateMany({ where: { id: u.id, totpLastStep: u.totpLastStep }, data: { totpLastStep: step } });
  if (claimed.count !== 1) return { ok: false };
  await prisma.auditLog.create({ data: { tenantId: u.tenantId, actor: u.email, action: "login.2fa_ok", entity: "user", entityId: u.id, summary: "Verificación en dos pasos correcta" } }).catch(() => {});
  return {
    ok: true,
    claims: { sub: u.id, email: u.email, name: u.name, role: u.role as SessionClaims["role"], tenantId: u.tenantId, barberId: u.barberId, tokenVersion: u.tokenVersion },
  };
}
