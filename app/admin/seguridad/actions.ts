"use server";
// Activar / desactivar la verificación en dos pasos de la cuenta que la usa.
import { revalidatePath } from "next/cache";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { generateTotpSecret, otpauthUri, verifyTotp } from "@/lib/totp";
import { rateLimit } from "@/lib/ratelimit";

async function me() {
  const s = await getValidSession();
  if (!s) throw new Error("forbidden");
  const u = await prisma.user.findUnique({ where: { id: s.sub }, select: { id: true, email: true, tenantId: true, totpSecret: true, totpEnabledAt: true, totpLastStep: true } });
  if (!u) throw new Error("forbidden");
  return u;
}

/** Paso 1: crea un secreto nuevo (aún sin activar) y devuelve lo que hay que meter en la app. */
export async function startTotpSetup(): Promise<{ ok: true; secret: string; uri: string } | { ok: false; error: string }> {
  const u = await me();
  if (u.totpEnabledAt) return { ok: false, error: "Ya está activada. Desactívala antes de configurarla de nuevo." };
  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: u.id }, data: { totpSecret: encryptSecret(secret), totpLastStep: 0 } });
  return { ok: true, secret, uri: otpauthUri(secret, u.email) };
}

/** Paso 2: el primer código correcto activa la verificación. */
export async function confirmTotpSetup(code: string): Promise<{ ok: boolean; error?: string }> {
  const u = await me();
  if (!rateLimit(`2fa-setup:${u.id}`, 8, 10 * 60_000).ok) return { ok: false, error: "Demasiados intentos. Espera unos minutos." };
  const secret = decryptSecret(u.totpSecret);
  const step = verifyTotp(secret, code);
  if (step === null) return { ok: false, error: "Código incorrecto. Comprueba que la hora del móvil es automática y prueba con el código nuevo." };
  await prisma.user.update({ where: { id: u.id }, data: { totpEnabledAt: new Date(), totpLastStep: step } });
  await prisma.auditLog.create({ data: { tenantId: u.tenantId, actor: u.email, action: "security.2fa_enabled", entity: "user", entityId: u.id, summary: "Verificación en dos pasos activada" } }).catch(() => {});
  revalidatePath("/admin/seguridad");
  return { ok: true };
}

/** Desactivar exige un código válido (quien tenga la sesión abierta no basta). */
export async function disableTotp(code: string): Promise<{ ok: boolean; error?: string }> {
  const u = await me();
  if (!u.totpEnabledAt) return { ok: true };
  if (!rateLimit(`2fa-disable:${u.id}`, 5, 10 * 60_000).ok) return { ok: false, error: "Demasiados intentos. Espera unos minutos." };
  const step = verifyTotp(decryptSecret(u.totpSecret), code);
  if (step === null || step <= u.totpLastStep) return { ok: false, error: "Código incorrecto." };
  await prisma.user.update({ where: { id: u.id }, data: { totpEnabledAt: null, totpSecret: "", totpLastStep: 0 } });
  await prisma.auditLog.create({ data: { tenantId: u.tenantId, actor: u.email, action: "security.2fa_disabled", entity: "user", entityId: u.id, summary: "Verificación en dos pasos desactivada" } }).catch(() => {});
  revalidatePath("/admin/seguridad");
  return { ok: true };
}
