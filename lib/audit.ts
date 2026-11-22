import "server-only";
import { prisma } from "./db";

export async function logAudit(opts: {
  tenantId?: string | null;
  actor?: string;
  action: string;
  entity?: string;
  entityId?: string;
  summary?: string;
  meta?: Record<string, unknown>;
  createdAt?: Date;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: opts.tenantId ?? null,
        actor: opts.actor || "sistema",
        action: opts.action,
        entity: opts.entity || "",
        entityId: opts.entityId || "",
        summary: opts.summary || "",
        meta: JSON.stringify(opts.meta || {}),
        ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
      },
    });
  } catch {
    // la auditoría nunca debe romper el flujo principal
  }
}
