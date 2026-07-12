"use server";

import { revalidatePath } from "next/cache";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { signatureSchema, firstError } from "@/lib/validation";
import { sanitizeEmailHtml } from "@/lib/leads/email-template";

type Result = { ok: boolean; error?: string };

/** Guarda la firma y datos de remitente del usuario logueado (Ajustes). */
export async function updateUserSignature(input: unknown): Promise<Result> {
  const s = await getValidSession();
  if (!s) return { ok: false, error: "No autorizado" };
  const parsed = signatureSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const d = parsed.data;
  const data: Record<string, unknown> = {};
  if (d.signatureHtml !== undefined) data.signatureHtml = sanitizeEmailHtml(d.signatureHtml);
  if (d.senderName !== undefined) data.senderName = d.senderName;
  if (d.senderRole !== undefined) data.senderRole = d.senderRole;
  if (d.replyTo !== undefined) data.replyTo = d.replyTo;
  try {
    await prisma.user.update({ where: { id: s.sub }, data: data as never });
    await logAudit({ actor: s.email, action: "user.signature", entity: "user", entityId: s.sub, summary: "Firma/remitente actualizados" });
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "No se pudo guardar: " + String(e) };
  }
}
