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

/** Guarda un parámetro global del sistema (solo admin; claves cifradas). */
export async function saveSystemSetting(key: string, value: string): Promise<Result> {
  const s = await getValidSession();
  if (!s || s.role !== "admin") return { ok: false, error: "No autorizado" };
  try {
    const { setSetting, SECRET_SETTINGS } = await import("@/lib/settings");
    await setSetting(key, value, s.email);
    await logAudit({
      tenantId: null, actor: s.email, action: "system.setting_changed", entity: "setting", entityId: key,
      summary: `Parámetro ${key} ${value === "" ? "devuelto al servidor" : SECRET_SETTINGS.has(key) ? "actualizado (clave cifrada)" : `= ${value}`}`,
    }).catch(() => {});
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: process.env.NODE_ENV === "production" ? "No se pudo guardar" : String(e) };
  }
}

/** Prueba el SMTP configurado: verifica conexión y manda un email real al admin. */
export async function testSystemSmtp(): Promise<Result> {
  const s = await getValidSession();
  if (!s || s.role !== "admin") return { ok: false, error: "No autorizado" };
  const { verifySmtp, sendMail } = await import("@/lib/email");
  const v = await verifySmtp();
  if (!v.ok) return { ok: false, error: `Conexión/credenciales: ${v.error}` };
  const r = await sendMail({
    to: s.email,
    subject: "Prueba de correo de Recepzia ✓",
    html: `<p>Este es el email de prueba del panel. Si lo estás leyendo, el correo del sistema funciona.</p>`,
  });
  if (!r.ok) return { ok: false, error: `Envío: ${r.error}` };
  await logAudit({ tenantId: null, actor: s.email, action: "system.smtp_tested", entity: "setting", entityId: "smtp", summary: "Prueba de SMTP correcta" }).catch(() => {});
  return { ok: true };
}

/** Activa el bot de Telegram del sistema: registra el webhook y devuelve el
 * enlace t.me para que el admin vincule su chat con un toque. */
export async function linkSystemTelegram(): Promise<Result & { link?: string }> {
  const s = await getValidSession();
  if (!s || s.role !== "admin") return { ok: false, error: "No autorizado" };
  try {
    const { getSetting, setSetting } = await import("@/lib/settings");
    const { tgApi, ensureWebhook } = await import("@/lib/telegram");
    if (!(await getSetting("telegram.token"))) return { ok: false, error: "Primero guarda el token del bot (campo de arriba)" };
    let secret = await getSetting("telegram.webhookSecret");
    if (!secret) {
      secret = (await import("node:crypto")).randomBytes(24).toString("base64url");
      await setSetting("telegram.webhookSecret", secret, s.email);
    }
    await ensureWebhook(process.env.PUBLIC_BASE_URL || "https://ruby.recepzia.com", secret);
    const code = (await import("node:crypto")).randomBytes(5).toString("hex").toUpperCase().slice(0, 8);
    await setSetting("telegram.adminLinkCode", code, s.email);
    const me = (await tgApi("getMe")) as { result?: { username?: string } };
    const username = me.result?.username || "";
    await logAudit({ tenantId: null, actor: s.email, action: "system.telegram_link", entity: "setting", entityId: "telegram", summary: "Webhook de Telegram activado" }).catch(() => {});
    return { ok: true, link: `https://t.me/${username}?start=${code}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo activar" };
  }
}

/** Manda un aviso de prueba al chat admin vinculado. */
export async function testSystemTelegram(): Promise<Result> {
  const s = await getValidSession();
  if (!s || s.role !== "admin") return { ok: false, error: "No autorizado" };
  const { getSetting } = await import("@/lib/settings");
  const { sendTelegram } = await import("@/lib/telegram");
  const chat = await getSetting("telegram.chatId");
  if (!chat) return { ok: false, error: "Aún no hay chat vinculado: pulsa «Vincular mi Telegram» y dale a Start en el bot" };
  const r = await sendTelegram(chat, "🔔 Prueba del panel: los avisos de sistema por Telegram funcionan.");
  return r.ok ? { ok: true } : { ok: false, error: r.error || "No se pudo enviar" };
}
