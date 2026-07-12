"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getValidSession, setActiveTenant } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";

export async function enterTenant(tenantId: string): Promise<void> {
  // getValidSession revalida contra BD: un admin desactivado/degradado no puede
  // entrar en tenants (revocación real, no solo decode del JWT de 30 d).
  const session = await getValidSession();
  if (!session || session.role !== "admin") return;
  await setActiveTenant(tenantId);
  redirect("/dashboard");
}

/** Kill-switch por barbería desde el orquestador: pausa o reactiva el bot de un
 * tenant entero. `paused` corta inbound (webhook) y outbound (dispatchSend). */
export async function setTenantStatus(tenantId: string, status: "active" | "paused"): Promise<void> {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return;
  await prisma.tenant.update({ where: { id: tenantId }, data: { status } });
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
