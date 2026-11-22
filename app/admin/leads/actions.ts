"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { generateLeadCopy } from "@/lib/leads/copy";
import { scoreLead, type LeadSignals } from "@/lib/leads/score";
import { leadPatchSchema, interactionSchema, leadStatusEnum, emailSendSchema, firstError, type LeadPatch } from "@/lib/validation";
import { sendMail } from "@/lib/email";
import { sanitizeEmailHtml, wrapEmailHtml } from "@/lib/leads/email-template";
import type { InteractionRow } from "@/components/leads/types";

// En producción no filtramos detalles internos de errores al cliente.
function errMsg(e: unknown): string {
  return process.env.NODE_ENV === "production" ? "error interno" : String(e);
}


type Result = { ok: boolean; error?: string };

async function assertAdmin() {
  // getValidSession revalida contra BD (usuario activo + rol admin vigente):
  // un ex-admin no conserva el CRM/PII con su JWT de 7 d.
  const s = await getValidSession();
  if (!s || s.role !== "admin") throw new Error("unauthorized");
  return s;
}

function revalidateLead(id?: string) {
  revalidatePath("/admin/leads");
  if (id) revalidatePath(`/admin/leads/${id}`);
}

/** Cambia solo el estado (usado por el tablero Kanban y el menú de fila). */
export async function updateLeadStatus(id: string, status: string): Promise<void> {
  const s = await assertAdmin();
  const parsed = leadStatusEnum.safeParse(status);
  if (!parsed.success) throw new Error("estado no válido");
  const lead = await prisma.lead.update({ where: { id }, data: { status: parsed.data } });
  await logAudit({ actor: s.email, action: "lead.status", entity: "lead", entityId: id, summary: `${lead.businessName} → ${status}` });
  revalidateLead(id);
}

/** Edición general de un lead. Recalcula score/tier si cambian las señales. */
export async function updateLead(id: string, patch: LeadPatch): Promise<Result> {
  const s = await assertAdmin();
  const parsed = leadPatchSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const p = parsed.data;

  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) return { ok: false, error: "Lead no encontrado" };

  const data: Record<string, unknown> = {};
  const cols = ["status", "notes", "owner", "phone", "email", "website", "instagram", "bookingSystem", "hasWhatsapp", "igActive", "hasOnlineBooking", "singleLocation", "igFollowers", "googleRating", "googleReviews", "sizeEstimate"] as const;
  for (const k of cols) {
    if (p[k] !== undefined) data[k] = p[k];
  }
  if (p.nextFollowUpAt !== undefined) {
    data.nextFollowUpAt = p.nextFollowUpAt ? new Date(p.nextFollowUpAt) : null;
  }

  // ¿Cambian señales que afectan al score?
  const signalKeys = ["hasOnlineBooking", "igActive", "hasWhatsapp", "phone", "sizeEstimate", "singleLocation", "googleReviews", "googleRating", "saturated", "bookingSystem"] as const;
  const touchesSignals = signalKeys.some((k) => p[k] !== undefined);
  if (touchesSignals) {
    let cur: LeadSignals = {};
    try { cur = JSON.parse(existing.signals || "{}"); } catch { /* ignore */ }
    const merged: LeadSignals = {
      hasOnlineBooking: p.hasOnlineBooking ?? existing.hasOnlineBooking,
      bookingSystem: p.bookingSystem ?? existing.bookingSystem,
      igActive: p.igActive ?? existing.igActive,
      igFollowers: p.igFollowers !== undefined ? p.igFollowers : existing.igFollowers,
      hasWhatsapp: p.hasWhatsapp ?? existing.hasWhatsapp,
      phone: p.phone ?? existing.phone,
      sizeEstimate: p.sizeEstimate !== undefined ? p.sizeEstimate : existing.sizeEstimate,
      singleLocation: p.singleLocation ?? existing.singleLocation,
      googleReviews: p.googleReviews !== undefined ? p.googleReviews : existing.googleReviews,
      googleRating: p.googleRating !== undefined ? p.googleRating : existing.googleRating,
      saturated: p.saturated ?? cur.saturated ?? false,
      usesAiReceptionist: cur.usesAiReceptionist ?? false,
      isChain: cur.isChain ?? false,
    };
    const { score, tier } = scoreLead(merged);
    data.signals = JSON.stringify(merged);
    data.score = score;
    data.tier = tier;
  }

  try {
    await prisma.lead.update({ where: { id }, data: data as never });
    await logAudit({ actor: s.email, action: "lead.update", entity: "lead", entityId: id, summary: `Editado ${existing.businessName}` });
    revalidateLead(id);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "No se pudo guardar: " + errMsg(e) };
  }
}

/** Registra una actividad manual (llamada/visita/nota…) en el historial. */
export async function addInteraction(leadId: string, input: unknown): Promise<Result> {
  const s = await assertAdmin();
  const parsed = interactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const i = parsed.data;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: "Lead no encontrado" };
  const when = i.occurredAt ? new Date(i.occurredAt) : new Date();
  try {
    await prisma.interaction.create({
      data: {
        leadId,
        channel: i.channel,
        direction: i.direction,
        status: i.status,
        subject: i.subject || "",
        body: i.body || "",
        actor: s.name || s.email,
        occurredAt: when,
      },
    });
    await prisma.lead.update({ where: { id: leadId }, data: { lastContactedAt: when } });
    await logAudit({ actor: s.email, action: "lead.interaction", entity: "lead", entityId: leadId, summary: `${i.channel} · ${lead.businessName}` });
    revalidateLead(leadId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "No se pudo registrar: " + errMsg(e) };
  }
}

/** Cambio de estado en lote. */
export async function bulkUpdateLeadStatus(ids: string[], status: string): Promise<{ ok: boolean; count: number; error?: string }> {
  const s = await assertAdmin();
  const parsed = leadStatusEnum.safeParse(status);
  if (!parsed.success) return { ok: false, count: 0, error: "estado no válido" };
  if (!ids.length) return { ok: false, count: 0, error: "sin selección" };
  const r = await prisma.lead.updateMany({ where: { id: { in: ids } }, data: { status: parsed.data } });
  await logAudit({ actor: s.email, action: "lead.bulkStatus", entity: "lead", summary: `${r.count} leads → ${status}` });
  revalidateLead();
  return { ok: true, count: r.count };
}

/** Genera copy IA para varios leads (secuencial para no saturar el proveedor). */
export async function bulkGenerateCopy(ids: string[]): Promise<{ ok: boolean; done: number; failed: number }> {
  const s = await assertAdmin();
  let done = 0, failed = 0;
  for (const id of ids) {
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) { failed++; continue; }
    try {
      const copy = await generateLeadCopy({
        businessName: lead.businessName,
        vertical: lead.vertical,
        zone: lead.zone,
        city: lead.city,
        hasOnlineBooking: lead.hasOnlineBooking,
        bookingSystem: lead.bookingSystem,
        igActive: lead.igActive,
        igFollowers: lead.igFollowers,
        googleReviews: lead.googleReviews,
        googleRating: lead.googleRating,
        sizeEstimate: lead.sizeEstimate,
        tier: lead.tier,
      });
      await prisma.lead.update({ where: { id }, data: { ...copy, copyGeneratedAt: new Date() } });
      done++;
    } catch {
      failed++;
    }
  }
  await logAudit({ actor: s.email, action: "lead.bulkCopy", entity: "lead", summary: `Copy IA: ${done} ok, ${failed} fallos` });
  revalidateLead();
  return { ok: true, done, failed };
}

/** Genera (o regenera) el copy IA de un lead. */
export async function generateLeadCopyAction(id: string): Promise<Result> {
  const s = await assertAdmin();
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) return { ok: false, error: "lead no encontrado" };
  try {
    const copy = await generateLeadCopy({
      businessName: lead.businessName,
      vertical: lead.vertical,
      zone: lead.zone,
      city: lead.city,
      hasOnlineBooking: lead.hasOnlineBooking,
      bookingSystem: lead.bookingSystem,
      igActive: lead.igActive,
      igFollowers: lead.igFollowers,
      googleReviews: lead.googleReviews,
      googleRating: lead.googleRating,
      sizeEstimate: lead.sizeEstimate,
      tier: lead.tier,
    });
    await prisma.lead.update({ where: { id }, data: { ...copy, copyGeneratedAt: new Date() } });
    await logAudit({ actor: s.email, action: "lead.copy", entity: "lead", entityId: id, summary: `Copy generado para ${lead.businessName}` });
    revalidateLead(id);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: errMsg(e) };
  }
}

/** Envía un email a un lead: compone (cuerpo + firma), envía por SMTP y registra la Interaction. */
export async function sendLeadEmail(leadId: string, input: unknown): Promise<Result> {
  const s = await assertAdmin();
  const parsed = emailSendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { to, subject, bodyHtml } = parsed.data;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return { ok: false, error: "Lead no encontrado" };
  const user = await prisma.user.findUnique({ where: { id: s.sub } });
  const cleanBody = sanitizeEmailHtml(bodyHtml);
  const signature = user?.signatureHtml ? sanitizeEmailHtml(user.signatureHtml) : "";
  const html = wrapEmailHtml(cleanBody, signature, true);
  const fromName = (user?.senderName || s.name || "").trim();
  const replyTo = user?.replyTo?.trim() || undefined;
  const listUnsubscribe = `<mailto:${process.env.SMTP_USER || "info@solunet.es"}?subject=BAJA>`;

  const res = await sendMail({ to, subject, html, replyTo, fromName, listUnsubscribe });

  await prisma.interaction.create({
    data: {
      leadId,
      channel: "email",
      direction: "out",
      status: res.ok ? "sent" : "bounced",
      subject,
      body: cleanBody,
      actor: s.name || s.email,
      meta: JSON.stringify({ to, messageId: res.messageId || null, error: res.error || null }),
    },
  });
  if (res.ok) {
    const advance = lead.status === "nuevo" || lead.status === "por_contactar";
    await prisma.lead.update({
      where: { id: leadId },
      data: { lastContactedAt: new Date(), ...(advance ? { status: "contactado" } : {}) },
    });
  }
  await logAudit({
    actor: s.email,
    action: "lead.email",
    entity: "lead",
    entityId: leadId,
    summary: res.ok ? `Email enviado a ${lead.businessName} (${to})` : `Fallo email ${lead.businessName}: ${res.error}`,
  });
  revalidateLead(leadId);
  return res.ok ? { ok: true } : { ok: false, error: "No se pudo enviar: " + (res.error || "error SMTP") };
}

/** Envía un email de prueba al propio usuario (botón de Ajustes). No registra Interaction. */
export async function sendTestEmail(to: string): Promise<Result> {
  const s = await assertAdmin();
  const parsed = z.string().trim().email("Email no válido").safeParse(to);
  if (!parsed.success) return { ok: false, error: "Email de destino no válido" };
  const user = await prisma.user.findUnique({ where: { id: s.sub } });
  const signature = user?.signatureHtml ? sanitizeEmailHtml(user.signatureHtml) : "";
  const saludo = user?.senderName ? ` ${user.senderName}` : "";
  const body =
    `<p>Hola${saludo},</p>` +
    `<p>Este es un <strong>email de prueba</strong> de Recepzia. Si lo ves en tu bandeja de entrada, ` +
    `tu correo está bien configurado para enviar desde el panel.</p>`;
  const html = wrapEmailHtml(body, signature, false);
  const res = await sendMail({
    to: parsed.data,
    subject: "Prueba de envío · Recepzia",
    html,
    fromName: (user?.senderName || s.name || "").trim(),
    replyTo: user?.replyTo?.trim() || undefined,
  });
  await logAudit({
    actor: s.email,
    action: "email.test",
    entity: "user",
    entityId: s.sub,
    summary: res.ok ? `Prueba enviada a ${to}` : `Fallo prueba: ${res.error}`,
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error || "error SMTP" };
}

/** Devuelve el historial de actividad de un lead (para el drawer). */
export async function getInteractions(leadId: string): Promise<InteractionRow[]> {
  await assertAdmin();
  const rows = await prisma.interaction.findMany({
    where: { leadId },
    orderBy: { occurredAt: "desc" },
    take: 100,
  });
  return rows.map((i) => ({
    id: i.id,
    channel: i.channel,
    direction: i.direction,
    status: i.status,
    subject: i.subject,
    body: i.body,
    actor: i.actor,
    occurredAt: i.occurredAt.toISOString(),
  }));
}

/** Borra un lead (sus interacciones caen en cascada). */
export async function deleteLead(id: string): Promise<Result> {
  const s = await assertAdmin();
  try {
    const lead = await prisma.lead.delete({ where: { id } });
    await logAudit({ actor: s.email, action: "lead.delete", entity: "lead", entityId: id, summary: `Borrado ${lead.businessName}` });
    revalidateLead();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "No se pudo borrar: " + errMsg(e) };
  }
}

/** Borra varios leads. */
export async function bulkDeleteLeads(ids: string[]): Promise<{ ok: boolean; count: number; error?: string }> {
  const s = await assertAdmin();
  if (!ids.length) return { ok: false, count: 0, error: "sin selección" };
  const r = await prisma.lead.deleteMany({ where: { id: { in: ids } } });
  await logAudit({ actor: s.email, action: "lead.bulkDelete", entity: "lead", summary: `${r.count} leads borrados` });
  revalidateLead();
  return { ok: true, count: r.count };
}
