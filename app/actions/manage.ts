"use server";

import { revalidatePath } from "next/cache";
import { cleanReviewUrl } from "@/lib/reviews";
import { prisma } from "@/lib/db";
import { getTenantContextStrict } from "@/lib/ctx";
import { hasRole, tenantPerms } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import {
  clientSchema,
  servicePatchSchema,
  serviceSchema,
  tenantSettingsRequestSchema,
  firstError,
} from "@/lib/validation";
import { addToWaitlist as addToWaitlistCore } from "@/lib/waitlist";
import { normalizePhone } from "@/lib/phone";
import { encryptSecret } from "@/lib/crypto";
import type { Role } from "@/lib/constants";
import { assistantNameFor } from "@/lib/vertical";

async function ownerCtx() {
  const ctx = await getTenantContextStrict();
  if (!hasRole(ctx.session.role as Role, "owner")) throw new Error("forbidden");
  return ctx;
}

// ---------- Clientes ----------
export async function createClient(input: { name: string; phone: string; email?: string }) {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  if (session.role === "barber" && !tenantPerms(tenant, session.role as Role).canEditClients) {
    return { ok: false, error: "Tu perfil no puede crear clientes — pídeselo al dueño" };
  }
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
  const { db, tenantId, session } = await ownerCtx();
  const c = await db.client.findFirst({ where: { id: clientId } });
  if (!c) return { ok: false };
  await db.client.updateMany({ where: { id: clientId }, data: { blocked: !c.blocked } });
  await logAudit({ tenantId, actor: session.email, action: "client.block", entity: "client", entityId: clientId, summary: c.blocked ? `Desbloqueado · ${c.name}` : `Bloqueado · ${c.name}` });
  revalidatePath("/dashboard/clients");
  revalidatePath(`/dashboard/clients/${clientId}`);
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

export async function updateService(serviceId: unknown, input: unknown) {
  const { db } = await ownerCtx();
  if (
    typeof serviceId !== "string" ||
    serviceId.length === 0 ||
    serviceId.length > 191
  ) {
    return { ok: false, error: "Servicio no válido" };
  }
  const parsed = servicePatchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const updated = await db.service.updateMany({
    where: { id: serviceId },
    data: parsed.data,
  });
  if (updated.count !== 1) return { ok: false, error: "Servicio no encontrado" };
  revalidatePath("/dashboard/services");
  return { ok: true };
}

// ---------- Ajustes del tenant ----------
export async function updateTenantSettings(input: unknown) {
  const { tenantId, session, tenant } = await ownerCtx();
  const parsed = tenantSettingsRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  // Saneado de la fidelidad en servidor (la UI no es frontera de confianza)
  const clean = { ...parsed.data };
  if (clean.loyaltyTarget !== undefined) {
    const t = Math.trunc(Number(clean.loyaltyTarget));
    clean.loyaltyTarget = Number.isFinite(t) ? Math.max(2, Math.min(50, t)) : 10;
  }
  if (clean.loyaltyReward !== undefined) clean.loyaltyReward = String(clean.loyaltyReward).trim().slice(0, 120);
  if (clean.reminderHours !== undefined) {
    const hours = String(clean.reminderHours).split(",").map((x) => Number(x.trim())).filter((n) => Number.isFinite(n) && n > 0 && n <= 168);
    if (hours.length === 0 || hours.length > 2) return { ok: false, error: "Recordatorios: 1 o 2 valores de horas (ej. 24,2) — es lo que se envía hoy" };
    (clean as Record<string, unknown>).reminderHours = JSON.stringify(hours.sort((a, b) => b - a));
  }
  if (clean.botName !== undefined) clean.botName = String(clean.botName).trim().slice(0, 30) || assistantNameFor(tenant.vertical);
  if (clean.botTone !== undefined && !["cercano", "formal", "neutro"].includes(String(clean.botTone))) clean.botTone = "cercano";
  if (clean.botGreeting !== undefined) clean.botGreeting = String(clean.botGreeting).trim().slice(0, 600);
  if (clean.botPersona !== undefined) clean.botPersona = String(clean.botPersona).trim().slice(0, 2000);
  if (clean.botClosedMessage !== undefined) clean.botClosedMessage = String(clean.botClosedMessage).trim().slice(0, 400);
  if (clean.botSchedule !== undefined) {
    try {
      const arr = JSON.parse(String(clean.botSchedule) || "[]");
      if (!Array.isArray(arr)) throw new Error("no-array");
      clean.botSchedule = arr.length ? JSON.stringify(arr) : "";
    } catch { return { ok: false, error: "Horario de atención: formato no válido" }; }
  }
  if (clean.bookingMinLeadMin !== undefined) clean.bookingMinLeadMin = Math.max(0, Math.min(2880, Math.trunc(Number(clean.bookingMinLeadMin) || 0)));
  if (clean.cancelWindowHours !== undefined) clean.cancelWindowHours = Math.max(0, Math.min(168, Math.trunc(Number(clean.cancelWindowHours) || 0)));
  if (clean.offerTtlMin !== undefined) clean.offerTtlMin = Math.max(5, Math.min(1440, Math.trunc(Number(clean.offerTtlMin) || 15)));
  if (clean.digestHour !== undefined) {
    const h = Math.trunc(Number(clean.digestHour));
    clean.digestHour = Number.isFinite(h) ? Math.max(0, Math.min(23, h)) : 21;
  }
  if (clean.digestPhone !== undefined) clean.digestPhone = String(clean.digestPhone).trim().slice(0, 24);
  if (clean.reviewUrl !== undefined) {
    const url = cleanReviewUrl(String(clean.reviewUrl));
    if (url === null) return { ok: false, error: "Enlace de reseñas: pega el enlace completo de tu ficha de Google (empieza por https://)" };
    clean.reviewUrl = url;
  }
  if (clean.reviewEnabled) {
    const url = clean.reviewUrl ?? (await prisma.tenant.findUnique({ where: { id: tenantId }, select: { reviewUrl: true } }))?.reviewUrl ?? "";
    if (!url) return { ok: false, error: "Para pedir reseñas, añade antes el enlace de tu ficha de Google" };
  }
  await prisma.tenant.update({ where: { id: tenantId }, data: clean });
  await logAudit({ tenantId, actor: session.email, action: "settings.updated", entity: "tenant", entityId: tenantId, summary: "Ajustes actualizados" });
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clients");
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
  // Solo la API oficial de Meta (la vía QR no oficial se retiró).
  if (data.waDriver === "meta") patch.waDriver = data.waDriver;
  if (data.waDisplayPhone !== undefined) patch.waDisplayPhone = data.waDisplayPhone.trim();
  if (data.waPhoneNumberId !== undefined) patch.waPhoneNumberId = data.waPhoneNumberId.trim() || null;
  if (data.waVerifyToken !== undefined) patch.waVerifyToken = data.waVerifyToken.trim();
  // Los secretos de Meta se guardan cifrados (AES-GCM); ver lib/crypto.ts.
  if (data.waAccessToken && data.waAccessToken.trim()) patch.waAccessToken = encryptSecret(data.waAccessToken.trim());
  if (data.waAppSecret && data.waAppSecret.trim()) patch.waAppSecret = encryptSecret(data.waAppSecret.trim());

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
  if ("ok" in wl) return { ok: false, error: wl.error };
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

export async function updateClient(clientId: string, input: import("@/lib/validation").ClientUpdateInput) {
  const { db, tenantId, session } = await ownerCtx();
  const { updateClientCore } = await import("@/lib/clients");
  const res = await updateClientCore(db, tenantId, clientId, input);
  if (!res.ok) return res;
  await logAudit({ tenantId, actor: session.email, action: "client.updated", entity: "client", entityId: clientId, summary: `Ficha editada · ${input.name}` });
  revalidatePath("/dashboard/clients");
  revalidatePath(`/dashboard/clients/${clientId}`);
  return { ok: true as const };
}

export async function toggleClientVip(clientId: string) {
  const { db, tenantId, session } = await ownerCtx();
  const { toggleClientVipCore } = await import("@/lib/clients");
  const res = await toggleClientVipCore(db, clientId);
  if (!res.ok) return { ok: false as const };
  await logAudit({ tenantId, actor: session.email, action: "client.vip", entity: "client", entityId: clientId, summary: res.vip ? "Marcado VIP" : "VIP retirado" });
  revalidatePath("/dashboard/clients");
  revalidatePath(`/dashboard/clients/${clientId}`);
  return { ok: true as const, vip: res.vip };
}

export async function toggleBotPause(conversationId: string) {
  const { db, tenantId, session } = await ownerCtx();
  const c = await db.waConversation.findFirst({ where: { id: conversationId } });
  if (!c) return { ok: false };
  await db.waConversation.updateMany({ where: { id: conversationId }, data: { botPaused: !c.botPaused } });
  // Auditado: el "quién y cuándo" de pausar/reactivar el bot importa para
  // entender por qué una conversación quedó en silencio.
  await logAudit({ tenantId, actor: session.email, action: "bot.pause", entity: "conversation", entityId: conversationId, summary: c.botPaused ? "Bot reactivado desde el panel" : "Bot pausado desde el panel (atiende humano)" });
  revalidatePath("/dashboard/whatsapp");
  revalidatePath(`/dashboard/whatsapp/${conversationId}`);
  return { ok: true };
}

/** Marca las notificaciones de la campana como vistas (resetea el badge). */
export async function markNotificationsSeen() {
  const { session } = await getTenantContextStrict();
  await prisma.user.update({ where: { id: session.sub }, data: { notifSeenAt: new Date() } }).catch(() => null);
  return { ok: true };
}

/** Borrado completo de la ficha del cliente (citas, esperas y conversaciones incluidas). */
export async function deleteClient(clientId: string) {
  const { db, tenantId, session } = await ownerCtx();
  const { deleteClientCore } = await import("@/lib/clients");
  const res = await deleteClientCore(db, clientId);
  if (!res.ok) return res;
  await logAudit({ tenantId, actor: session.email, action: "client.deleted", entity: "client", entityId: clientId, summary: `Ficha eliminada · ${res.name}` });
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/whatsapp");
  return { ok: true as const };
}

/** Prioridad manual en la lista de espera (10 = priorizado, 0 = normal). */
export async function setWaitlistPriority(waitlistId: string, priority: number) {
  const { db, tenantId, session } = await ownerCtx();
  const row = await db.waitlist.findFirst({ where: { id: waitlistId }, include: { client: true } });
  if (!row) return { ok: false };
  const p = priority >= 10 ? 10 : 0;
  await db.waitlist.updateMany({ where: { id: waitlistId }, data: { priority: p } });
  await logAudit({ tenantId, actor: session.email, action: "waitlist.priority", entity: "waitlist", entityId: waitlistId, summary: `${row.client.name} ${p > 0 ? "priorizado" : "prioridad normal"}` });
  revalidatePath("/dashboard/waitlist");
  return { ok: true, priority: p };
}

/**
 * Respuesta MANUAL del negocio en una conversación de WhatsApp. Es la pieza
 * que faltaba para que "pasar con humano" no fuera un callejón sin salida:
 * el número vive en la Cloud API, así que la app normal de WhatsApp no sirve
 * y la única vía de respuesta humana es esta. Sujeto a la ventana de 24h de
 * Meta (si está cerrada, el error se devuelve legible para mostrarlo en la UI).
 */
export async function sendManualMessage(conversationId: string, text: string) {
  const { db, tenantId, session } = await ownerCtx();
  const body = (text || "").trim().slice(0, 1000);
  if (!body) return { ok: false, error: "mensaje vacío" };
  const c = await db.waConversation.findFirst({ where: { id: conversationId } });
  if (!c) return { ok: false, error: "conversación no encontrada" };
  try {
    const { sendWa } = await import("@/lib/wa/send");
    await sendWa(tenantId, c.phone, body, { kind: "manual", clientId: c.clientId, meta: { by: session.email || session.role } });
  } catch (e) {
    const msg = String(e);
    const window24 = msg.includes("131047");
    return {
      ok: false,
      error: window24
        ? "WhatsApp no permite escribir: han pasado más de 24h desde el último mensaje del cliente."
        : "No se pudo enviar el mensaje. Revisa la conexión de WhatsApp.",
    };
  }
  await logAudit({ tenantId, actor: session.email || "owner", action: "wa.manual", entity: "conversation", entityId: conversationId, summary: `Respuesta manual · ${body.slice(0, 60)}` });
  revalidatePath(`/dashboard/whatsapp/${conversationId}`);
  return { ok: true };
}

/** Telegram del negocio: genera el enlace de vinculación (owner). */
export async function generateTelegramLink(): Promise<{ ok: boolean; link?: string; error?: string }> {
  const { db, tenantId, session } = await getTenantContextStrict();
  if (!hasRole(session.role as Role, "owner")) return { ok: false, error: "Solo el dueño" };
  try {
    const { tgApi, telegramConfigured } = await import("@/lib/telegram");
    if (!(await telegramConfigured())) return { ok: false, error: "El sistema aún no tiene bot de Telegram configurado — dínoslo y lo activamos" };
    const code = (await import("node:crypto")).randomBytes(5).toString("hex").toUpperCase().slice(0, 8);
    await db.tenant.updateMany({ where: { id: tenantId }, data: { telegramLinkCode: code } });
    const me = (await tgApi("getMe")) as { result?: { username?: string } };
    await logAudit({ tenantId, actor: session.email, action: "tenant.telegram_link", entity: "tenant", entityId: tenantId, summary: "Enlace de vinculación de Telegram generado" });
    return { ok: true, link: `https://t.me/${me.result?.username || ""}?start=${code}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo generar" };
  }
}

/** Desvincula el Telegram del negocio. */
export async function unlinkTelegram(): Promise<{ ok: boolean; error?: string }> {
  const { db, tenantId, session } = await getTenantContextStrict();
  if (!hasRole(session.role as Role, "owner")) return { ok: false, error: "Solo el dueño" };
  await db.tenant.updateMany({ where: { id: tenantId }, data: { telegramChatId: "", telegramLinkCode: "" } });
  await logAudit({ tenantId, actor: session.email, action: "tenant.telegram_unlink", entity: "tenant", entityId: tenantId, summary: "Telegram desvinculado" });
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

/** Aviso de prueba al Telegram del negocio. */
export async function testTenantTelegram(): Promise<{ ok: boolean; error?: string }> {
  const { db, tenantId, session, tenant } = await getTenantContextStrict();
  if (!hasRole(session.role as Role, "owner")) return { ok: false, error: "Solo el dueño" };
  const fresh = await db.tenant.findFirst({ where: { id: tenantId }, select: { telegramChatId: true } });
  if (!fresh?.telegramChatId) return { ok: false, error: "Aún no está vinculado" };
  const { sendTelegram } = await import("@/lib/telegram");
  const r = await sendTelegram(fresh.telegramChatId, `🔔 Prueba de ${tenant.name}: los avisos por Telegram funcionan.`);
  return r.ok ? { ok: true } : { ok: false, error: r.error || "No se pudo enviar" };
}


/** ¿Ya está vinculado el Telegram del negocio? (para la detección automática) */
export async function checkTelegramLinked(): Promise<{ linked: boolean }> {
  const { db, tenantId } = await getTenantContextStrict();
  const t = await db.tenant.findFirst({ where: { id: tenantId }, select: { telegramChatId: true } });
  return { linked: !!t?.telegramChatId };
}
