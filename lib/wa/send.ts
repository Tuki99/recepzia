import "server-only";
import { prisma } from "../db";
import { tenantDb } from "../tenant-db";

/**
 * Envío de WhatsApp por tenant. Cada barbería usa SU número (waAccessToken +
 * waPhoneNumberId del tenant). En dev persiste en BD (lo ve el simulador y
 * Conversaciones). Las conversaciones quedan aisladas por tenantId.
 */
export async function getOrCreateConversation(tenantId: string, phone: string, clientId?: string | null) {
  const db = tenantDb(tenantId);
  let conv = await db.waConversation.findFirst({ where: { phone } });
  if (!conv) {
    conv = await db.waConversation.create({ data: { tenantId, phone, clientId: clientId ?? undefined } });
  } else if (clientId && !conv.clientId) {
    await db.waConversation.updateMany({ where: { id: conv.id }, data: { clientId } });
    conv = { ...conv, clientId };
  }
  return conv;
}

// Despacha el envío real según el driver del tenant (meta | baileys).
// Exportada para test (kill-switch por-tenant, ver test/wa-killswitch.test.ts).
export async function dispatchSend(tenantId: string, phone: string, body: string): Promise<void> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waDriver: true, status: true } });
  // Kill-switch por barbería: si está pausada o de baja, no se transmite nada a
  // WhatsApp (defensa en profundidad: cubre bot, recordatorios y ofertas de hueco).
  if (tenant?.status === "paused" || tenant?.status === "churned") return;
  if (tenant?.waDriver === "baileys") {
    const { sendViaBaileys } = await import("./baileys");
    await sendViaBaileys(tenantId, phone, body);
    return;
  }
  await sendViaMeta(tenantId, phone, body);
}

async function sendViaMeta(tenantId: string, phone: string, body: string): Promise<void> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waAccessToken: true, waPhoneNumberId: true } });
  const token = tenant?.waAccessToken;
  const phoneId = tenant?.waPhoneNumberId;
  if (!token || !phoneId) return; // sin credenciales: solo dev (no se envía a Meta)
  try {
    await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: phone.replace(/[^\d]/g, ""), type: "text", text: { body } }),
    });
  } catch (e) {
    console.error("WA send error", e);
  }
}

export async function sendWa(
  tenantId: string,
  phone: string,
  body: string,
  opts: { kind?: string; meta?: Record<string, unknown>; clientId?: string | null } = {}
) {
  const db = tenantDb(tenantId);
  const conv = await getOrCreateConversation(tenantId, phone, opts.clientId);
  await db.waMessage.create({
    data: { tenantId, conversationId: conv.id, direction: "out", body, kind: opts.kind || "text", meta: JSON.stringify(opts.meta || {}) },
  });
  await db.waConversation.updateMany({ where: { id: conv.id }, data: { lastMessageAt: new Date() } });
  await dispatchSend(tenantId, phone, body);
  return conv;
}

export async function recordIncoming(tenantId: string, phone: string, body: string, clientId?: string | null) {
  const db = tenantDb(tenantId);
  const conv = await getOrCreateConversation(tenantId, phone, clientId);
  await db.waMessage.create({ data: { tenantId, conversationId: conv.id, direction: "in", body } });
  await db.waConversation.updateMany({ where: { id: conv.id }, data: { lastMessageAt: new Date(), unread: { increment: 1 } } });
  return conv;
}
