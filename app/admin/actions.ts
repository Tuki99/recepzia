"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getValidSession, setActiveTenant, revokeUserSessions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";

/** Alta completa de una barbería nueva (wizard de /admin/new). */
export async function createTenant(input: import("@/lib/tenants").NewTenantInput) {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return { ok: false as const, error: "Solo el admin puede dar altas" };
  const { createTenantFull } = await import("@/lib/tenants");
  const res = await createTenantFull(input);
  if (res.ok) revalidatePath("/admin");
  return res;
}

export async function enterTenant(tenantId: string): Promise<void> {
  // getValidSession revalida contra BD: un admin desactivado/degradado no puede
  // entrar en tenants (revocación real, no solo decode del JWT de 7 d).
  const session = await getValidSession();
  if (!session || session.role !== "admin") return;
  await setActiveTenant(tenantId);
  redirect("/dashboard");
}

/** Kill-switch por barbería desde el orquestador: pausa o reactiva el bot de un
 * tenant entero. `paused` corta inbound (webhook, Baileys) y outbound (dispatchSend). */
export async function setTenantStatus(tenantId: string, status: "active" | "paused"): Promise<void> {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return;
  await prisma.tenant.update({ where: { id: tenantId }, data: { status } });
  if (status === "paused") {
    // Defensa en profundidad: si el tenant usa Baileys (sesión en memoria), la
    // desconecta. El check de tenant.status en messages.upsert ya corta el
    // procesamiento aunque el socket tarde en cerrarse.
    const { logoutTenant } = await import("@/lib/wa/baileys");
    await logoutTenant(tenantId).catch(() => {});
  }
  await logAudit({
    tenantId,
    actor: session.email,
    action: status === "paused" ? "tenant.bot_paused" : "tenant.bot_resumed",
    entity: "tenant",
    entityId: tenantId,
    summary: status === "paused" ? "Bot pausado (kill-switch)" : "Bot reactivado",
  }).catch(() => {});
  revalidatePath("/admin");
}

/** Cierra TODAS las sesiones activas de un usuario (sube tokenVersion): uso de
 * incidente (credencial comprometida, empleado que se va) hasta que exista un
 * editor de staff self-serve (Fase C) con este botón integrado. */
export async function forceLogoutUser(userId: string): Promise<{ ok: boolean; error?: string }> {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return { ok: false, error: "No autorizado" };
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false, error: "Usuario no encontrado" };
  await revokeUserSessions(userId);
  await logAudit({
    tenantId: user.tenantId,
    actor: session.email,
    action: "user.sessions_revoked",
    entity: "user",
    entityId: userId,
    summary: `Sesiones cerradas para ${user.email} (incidente / admin)`,
  }).catch(() => {});
  return { ok: true };
}
