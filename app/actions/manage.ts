"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getTenantContextStrict } from "@/lib/ctx";
import { hasRole } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { clientSchema, serviceSchema, firstError } from "@/lib/validation";
import { addToWaitlist as addToWaitlistCore } from "@/lib/waitlist";
import { normalizePhone } from "@/lib/phone";
import type { Role } from "@/lib/constants";

async function ownerCtx() {
  const ctx = await getTenantContextStrict();
  if (!hasRole(ctx.session.role as Role, "owner")) throw new Error("forbidden");
  return ctx;
}

// ---------- Clientes ----------
export async function createClient(input: { name: string; phone: string; email?: string }) {
  const { db, tenantId, session } = await getTenantContextStrict();
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { name, email } = parsed.data;
  const phone = normalizePhone(parsed.data.phone);
  const existing = await db.client.findFirst({ where: { phone } });
  if (existing) return { ok: false, error: "Ya existe un cliente con ese teléfono" };
  try {
    const c = await db.client.create({ data: { tenantId, name, phone, email: email || null } });
    await logAudit({ tenantId, actor: session.email, action: "client.created", entity: "client", entityId: c.id, summary: c.name });
    revalidatePath("/dashboard/clients");
    return { ok: true, id: c.id };
  } catch (e) {
    return { ok: false, error: "No se pudo crear el cliente. Inténtalo de nuevo." + (process.env.NODE_ENV !== "production" ? ` (${String(e)})` : "") };
  }
}

export async function toggleClientBlock(clientId: string) {
  const { db } = await ownerCtx();
  const c = await db.client.findFirst({ where: { id: clientId } });
  if (!c) return { ok: false };
  await db.client.updateMany({ where: { id: clientId }, data: { blocked: !c.blocked } });
  revalidatePath("/dashboard/clients");
  return { ok: true };
}

// ---------- Servicios ----------
export async function createService(input: { name: string; durationMin: number; priceCents: number; category?: string }) {
  const { db, tenantId, session } = await ownerCtx();
  const parsed = serviceSchema.safeParse({
    ...input,
    durationMin: input.durationMin || 30,
    priceCents: input.priceCents ?? 1500,
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { name, durationMin, priceCents, category } = parsed.data;
  try {
    const count = await db.service.count();
    const s = await db.service.create({ data: { tenantId, name, durationMin, priceCents, category: category || "Corte", sortOrder: count } });
    await logAudit({ tenantId, actor: session.email, action: "service.created", entity: "service", entityId: s.id, summary: s.name });
    revalidatePath("/dashboard/services");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: "No se pudo crear el servicio. Inténtalo de nuevo." + (process.env.NODE_ENV !== "production" ? ` (${String(e)})` : "") };
  }
}

export async function toggleService(serviceId: string) {
  const { db } = await ownerCtx();
  const s = await db.service.findFirst({ where: { id: serviceId } });
  if (!s) return { ok: false };
  await db.service.updateMany({ where: { id: serviceId }, data: { active: !s.active } });
  revalidatePath("/dashboard/services");
  return { ok: true };
}

export async function updateService(serviceId: string, data: { priceCents?: number; durationMin?: number }) {
  const { db } = await ownerCtx();
  await db.service.updateMany({ where: { id: serviceId }, data });
  revalidatePath("/dashboard/services");
  return { ok: true };
}

// ---------- Ajustes del tenant ----------
export async function updateTenantSettings(data: {
  name?: string; tagline?: string; phone?: string; address?: string; city?: string;
  primaryColor?: string; accentColor?: string;
  waitlistEnabled?: boolean; depositEnabled?: boolean; barberSeesRevenue?: boolean;
}) {
  const { tenantId, session } = await ownerCtx();
  await prisma.tenant.update({ where: { id: tenantId }, data });
  await logAudit({ tenantId, actor: session.email, action: "settings.updated", entity: "tenant", entityId: tenantId, summary: "Ajustes actualizados" });
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { ok: true };
}

// ---------- Conexión de WhatsApp (Meta) por barbería ----------
export async function updateTenantWhatsApp(data: {
  waDisplayPhone?: string;
  waPhoneNumberId?: string;
  waAccessToken?: string;
  waAppSecret?: string;
  waVerifyToken?: string;
  waDriver?: string;
}) {
  const { tenantId, session } = await ownerCtx();
  // Si el token viene vacío, NO lo sobreescribimos (para no borrarlo al editar).
  const patch: Record<string, unknown> = {};
  if (data.waDriver === "meta" || data.waDriver === "baileys") patch.waDriver = data.waDriver;
  if (data.waDisplayPhone !== undefined) patch.waDisplayPhone = data.waDisplayPhone.trim();
  if (data.waPhoneNumberId !== undefined) patch.waPhoneNumberId = data.waPhoneNumberId.trim() || null;
  if (data.waVerifyToken !== undefined) patch.waVerifyToken = data.waVerifyToken.trim();
  if (data.waAccessToken && data.waAccessToken.trim()) patch.waAccessToken = data.waAccessToken.trim();
  if (data.waAppSecret && data.waAppSecret.trim()) patch.waAppSecret = data.waAppSecret.trim();

  // Estado conectado = hay phoneNumberId + algún token guardado
  const current = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waAccessToken: true, waPhoneNumberId: true } });
  const willPhone = (patch.waPhoneNumberId as string | null | undefined) ?? current?.waPhoneNumberId;
  const willToken = (patch.waAccessToken as string | undefined) ?? current?.waAccessToken;
  patch.waConnected = !!(willPhone && willToken);

  await prisma.tenant.update({ where: { id: tenantId }, data: patch });
  await logAudit({ tenantId, actor: session.email, action: "wa.configured", entity: "tenant", entityId: tenantId, summary: patch.waConnected ? "WhatsApp conectado" : "WhatsApp actualizado" });
  revalidatePath("/dashboard/whatsapp");
  return { ok: true, connected: patch.waConnected };
}

// ---------- Lista de espera (alta manual — recepción apunta a quien llama/pasa) ----------
export async function createWaitlistEntry(input: {
  clientId?: string;
  clientName?: string;
  clientPhone?: string;
  serviceId: string;
  barberId?: string | null;
}) {
  const { db, tenantId, session } = await ownerCtx();
  let clientId = input.clientId;
  if (!clientId) {
    if (!input.clientName || !input.clientPhone) return { ok: false, error: "Faltan datos del cliente" };
    const phone = normalizePhone(input.clientPhone);
    const existing = await db.client.findFirst({ where: { phone } });
    clientId = existing ? existing.id : (await db.client.create({ data: { tenantId, name: input.clientName, phone } })).id;
  }
  const wl = await addToWaitlistCore(db, tenantId, { clientId, serviceId: input.serviceId, barberId: input.barberId ?? null });
  await logAudit({ tenantId, actor: session.email, action: "waitlist.added", entity: "waitlist", entityId: wl.id, summary: "Alta manual en lista de espera" });
  revalidatePath("/dashboard/waitlist");
  return { ok: true, id: wl.id };
}

export async function removeFromWaitlist(waitlistId: string) {
  const { db, tenantId, session } = await ownerCtx();
  await db.waitlist.updateMany({ where: { id: waitlistId }, data: { status: "cancelled" } });
  await logAudit({ tenantId, actor: session.email, action: "waitlist.removed", entity: "waitlist", entityId: waitlistId, summary: "Quitado de la lista de espera" });
  revalidatePath("/dashboard/waitlist");
  return { ok: true };
}

export async function toggleBotPause(conversationId: string) {
  const { db } = await ownerCtx();
  const c = await db.waConversation.findFirst({ where: { id: conversationId } });
  if (!c) return { ok: false };
  await db.waConversation.updateMany({ where: { id: conversationId }, data: { botPaused: !c.botPaused } });
  revalidatePath("/dashboard/whatsapp");
  return { ok: true };
}
