"use server";
// Recuperación de contraseña self-service. Nunca revela si el email existe.
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { makeRecoveryToken, completeRecovery } from "@/lib/recover";
import { rateLimit } from "@/lib/ratelimit";
import { sendMail } from "@/lib/email";
import { recoveryOrigin } from "@/lib/host-brand";
import { botNameOf } from "@/lib/receptionist";

export async function requestPasswordRecovery(email: string): Promise<{ ok: true }> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const rl = rateLimit(`recover:${ip}`, 3, 15 * 60_000);
  // Siempre la misma respuesta: sin enumeración ni señal de rate limit.
  if (!rl.ok) return { ok: true };

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user || !user.active) return { ok: true };

  // El Host de la petición lo controla el cliente y no puede formar parte de
  // un enlace que contiene un token. El origen sale del sector del negocio del
  // usuario (lista cerrada de vertical.ts) o de configuración operativa.
  const tenant = user.tenantId
    ? await prisma.tenant.findUnique({ where: { id: user.tenantId }, select: { vertical: true, botName: true } })
    : null;
  const origin = recoveryOrigin(tenant?.vertical ?? null, process.env.PUBLIC_BASE_URL);
  const bot = tenant ? botNameOf(tenant) : "Recepzia";
  const link = new URL("/login/reset", origin);
  link.searchParams.set("token", makeRecoveryToken(user));
  await sendMail({
    to: user.email,
    subject: "Restablecer tu contraseña de Recepzia",
    html: `<p>Hola ${user.name},</p><p>Alguien (esperamos que tú) ha pedido restablecer tu contraseña de Recepzia. El enlace vale 30 minutos y un solo uso:</p><p><a href="${link.toString()}">Restablecer contraseña</a></p><p>Si no has sido tú, ignora este correo: tu contraseña sigue igual.</p><p>— ${bot} · Recepzia</p>`,
  }).catch(() => {}); // el fallo de SMTP tampoco se revela
  return { ok: true };
}

export async function performPasswordRecovery(token: string, next: string) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const rl = rateLimit(`recover-do:${ip}`, 10, 15 * 60_000);
  if (!rl.ok) return { ok: false as const, error: "Demasiados intentos. Espera unos minutos." };
  return completeRecovery(token, next);
}
