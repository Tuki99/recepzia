// Auth de servidor: bcrypt + cookies + endurecimiento (bloqueo por intentos).
import "server-only";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./db";
import {
  encodeSession,
  decodeSession,
  SESSION_COOKIE,
  ACTIVE_TENANT_COOKIE,
  type SessionClaims,
} from "./jwt";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// Hash dummy para igualar el tiempo de respuesta cuando el email no existe.
const DUMMY_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8DSoQ8j6mE0z2t3kQ8s5q2bQ0Z4Hy";

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export type AuthResult =
  | { ok: true; claims: SessionClaims }
  | { ok: false; reason: "invalid" | "locked" | "inactive" };

/** Verifica credenciales con bloqueo por fuerza bruta y auditoría. El campo
 * histórico `email` también puede contener un nombre de usuario de barbero. */
export async function authenticate(identity: string, password: string, ip?: string): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: identity.toLowerCase().trim() } });

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH); // igualar timing
    return { ok: false, reason: "invalid" };
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    return { ok: false, reason: "locked" };
  }
  if (!user.active) return { ok: false, reason: "inactive" };

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedAttempts + 1;
    const lock = attempts >= MAX_ATTEMPTS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
      },
    });
    await prisma.auditLog.create({
      data: { tenantId: user.tenantId, actor: user.email, action: "login.failed", entity: "user", entityId: user.id, summary: lock ? "Cuenta bloqueada por intentos" : "Contraseña incorrecta" },
    }).catch(() => {});
    return { ok: false, reason: lock ? "locked" : "invalid" };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), lastLoginIp: ip || null },
  });
  await prisma.auditLog.create({
    data: { tenantId: user.tenantId, actor: user.email, action: "login.ok", entity: "user", entityId: user.id, summary: `Acceso correcto${ip ? ` desde ${ip}` : ""}` },
  }).catch(() => {});

  return {
    ok: true,
    claims: {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as SessionClaims["role"],
      tenantId: user.tenantId,
      barberId: user.barberId,
      tokenVersion: user.tokenVersion,
    },
  };
}

export async function startSession(claims: SessionClaims): Promise<void> {
  const token = await encodeSession(claims);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

/** Invalida TODAS las sesiones activas de un usuario subiendo su tokenVersion.
 * Úsalo al cambiar la contraseña, en "cerrar todas las sesiones", o ante un
 * incidente: los JWT emitidos antes dejan de revalidar en getValidSession. */
export async function revokeUserSessions(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(ACTIVE_TENANT_COOKIE);
}

export async function getSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return decodeSession(token);
}

/**
 * Revalida los claims del token contra la BD: el usuario debe existir, seguir
 * activo y conservar el mismo rol/tenant/barbero que llevaba el JWT. Si algo
 * cambió (desactivado, borrado, cambio de rol o de barbería) devuelve null, de
 * modo que las sesiones antiguas (JWT de 30 días) dejan de ser válidas al
 * instante en vez de arrastrar permisos caducados. Solo para uso en servidor
 * (Node), NO en el middleware edge (no hay Prisma allí).
 */
export async function revalidateClaims(claims: SessionClaims): Promise<SessionClaims | null> {
  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user || !user.active) return null;
  if (user.role !== claims.role) return null;
  if ((user.tenantId ?? null) !== (claims.tenantId ?? null)) return null;
  if ((user.barberId ?? null) !== (claims.barberId ?? null)) return null;
  // tokenVersion: cambiar la contraseña o "cerrar sesiones" sube la versión en BD
  // e invalida cualquier JWT emitido antes, aunque no haya expirado.
  if ((user.tokenVersion ?? 0) !== (claims.tokenVersion ?? 0)) return null;
  return claims;
}

/** Sesión decodificada Y revalidada contra la BD (chokepoint de servidor). */
export async function getValidSession(): Promise<SessionClaims | null> {
  const claims = await getSession();
  if (!claims) return null;
  return revalidateClaims(claims);
}

/** Tenant activo: el del usuario, o el seleccionado por el admin (cookie). */
export async function getActiveTenantId(session: SessionClaims): Promise<string | null> {
  if (session.role !== "admin") return session.tenantId;
  const store = await cookies();
  return store.get(ACTIVE_TENANT_COOKIE)?.value || null;
}

export async function setActiveTenant(tenantId: string): Promise<void> {
  const store = await cookies();
  store.set(ACTIVE_TENANT_COOKIE, tenantId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}
