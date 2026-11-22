// Gestión de usuarios del panel (admin): crear, editar, resetear contraseña.
// Cores puros y testeables; los guards de sesión viven en las server actions.
import crypto from "node:crypto";
import { prisma } from "./db";
import { hashPassword, verifyPassword } from "./auth";
import { logAudit } from "./audit";

export type UserResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const ROLES = ["admin", "owner", "barber"] as const;
export type PanelRole = (typeof ROLES)[number];

/** Contraseña autogenerada legible (sin ambiguos O/0/l/1), 14 chars, CSPRNG. Única fuente. */
export function generatePassword(len = 14): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.randomBytes(len)).map((b) => alphabet[b % alphabet.length]).join("");
}

/** Alta de usuario del panel. admin → sin tenant; owner/barber → tenant obligatorio. */
export async function createUserCore(input: {
  email: string;
  name: string;
  role: PanelRole;
  tenantId?: string | null;
  actor: string;
}): Promise<UserResult<{ id: string; password: string }>> {
  const email = input.email.toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Email no válido" };
  if (!ROLES.includes(input.role)) return { ok: false, error: "Rol no válido" };
  const tenantId = input.role === "admin" ? null : input.tenantId || null;
  if (input.role !== "admin" && !tenantId) return { ok: false, error: "Ese rol necesita una barbería asignada" };
  if (tenantId) {
    const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true } });
    if (!t) return { ok: false, error: "La barbería indicada no existe" };
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { ok: false, error: "Ya existe un usuario con ese email" };

  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email, name: input.name.trim() || email.split("@")[0], role: input.role, tenantId, passwordHash },
  });
  await logAudit({ tenantId, actor: input.actor, action: "user.created", entity: "user", entityId: user.id, summary: `Usuario ${email} (${input.role}) creado desde el panel` }).catch(() => {});
  return { ok: true, id: user.id, password };
}

/** Edición de usuario. Desactivar revoca sesiones (tokenVersion). */
export async function updateUserCore(
  id: string,
  patch: { name?: string; role?: PanelRole; active?: boolean; tenantId?: string | null },
  actor: string
): Promise<UserResult> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return { ok: false, error: "Usuario no encontrado" };
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = patch.name.trim();
  if (patch.role !== undefined) {
    if (!ROLES.includes(patch.role)) return { ok: false, error: "Rol no válido" };
    data.role = patch.role;
    data.tenantId = patch.role === "admin" ? null : (patch.tenantId ?? user.tenantId);
    if (patch.role !== "admin" && !data.tenantId) return { ok: false, error: "Ese rol necesita una barbería asignada" };
  } else if (patch.tenantId !== undefined) {
    data.tenantId = patch.tenantId;
  }
  if (patch.active !== undefined && patch.active !== user.active) {
    data.active = patch.active;
    if (!patch.active) data.tokenVersion = { increment: 1 }; // corta sesiones vivas
  }
  if (Object.keys(data).length === 0) return { ok: true };
  await prisma.user.update({ where: { id }, data });
  await logAudit({ tenantId: user.tenantId, actor, action: "user.updated", entity: "user", entityId: id, summary: `Usuario ${user.email} actualizado (${Object.keys(data).join(", ")})` }).catch(() => {});
  return { ok: true };
}

/** Cambio de contraseña por el PROPIO usuario (exige la actual). Revoca todas
 *  sus sesiones (también la actual: deberá volver a entrar con la nueva). */
export async function changeOwnPasswordCore(userId: string, current: string, next: string): Promise<UserResult> {
  if (next.length < 10) return { ok: false, error: "La nueva contraseña debe tener al menos 10 caracteres" };
  if (next.length > 72) return { ok: false, error: "Máximo 72 caracteres" };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false, error: "Usuario no encontrado" };
  const valid = await verifyPassword(current, user.passwordHash);
  if (!valid) return { ok: false, error: "La contraseña actual no es correcta" };
  const passwordHash = await hashPassword(next);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash, tokenVersion: { increment: 1 } } });
  await logAudit({ tenantId: user.tenantId, actor: user.email, action: "user.password_changed", entity: "user", entityId: userId, summary: "Contraseña cambiada por el propio usuario" }).catch(() => {});
  return { ok: true };
}

/** Reset del login de un profesional por su dueño (scoped al tenant).
 *  Devuelve contraseña one-time y revoca las sesiones del profesional. */
export async function resetBarberPasswordCore(tenantId: string, barberId: string, actor: string): Promise<UserResult<{ password: string; email: string }>> {
  const user = await prisma.user.findFirst({ where: { barberId, tenantId } });
  if (!user) return { ok: false, error: "Ese profesional no tiene acceso al panel" };
  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash, tokenVersion: { increment: 1 } } });
  await logAudit({ tenantId, actor, action: "user.password_reset", entity: "user", entityId: user.id, summary: `Contraseña del profesional ${user.email} regenerada por el dueño` }).catch(() => {});
  return { ok: true, password, email: user.email };
}

/** Nueva contraseña autogenerada; revoca sesiones. Se muestra UNA vez. */
export async function resetPasswordCore(id: string, actor: string): Promise<UserResult<{ password: string }>> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return { ok: false, error: "Usuario no encontrado" };
  const password = generatePassword();
  const passwordHash = await hashPassword(password);
  await prisma.user.update({ where: { id }, data: { passwordHash, tokenVersion: { increment: 1 } } });
  await logAudit({ tenantId: user.tenantId, actor, action: "user.password_reset", entity: "user", entityId: id, summary: `Contraseña regenerada para ${user.email}` }).catch(() => {});
  return { ok: true, password };
}
