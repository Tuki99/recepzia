import "server-only";
import { Prisma } from "@prisma/client";
import { waCredsFor } from "../demo-hub";
import { prisma } from "../db";
import { tenantDb } from "../tenant-db";
import { decryptSecret } from "../crypto";
import { recordIncident, metaCodeFrom, explainMetaCode } from "../incidents";
import { toWhatsAppFormat } from "./format";

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Envío de WhatsApp por tenant. Cada barbería usa SU número (waAccessToken +
 * waPhoneNumberId del tenant). En dev persiste en BD (lo ve el simulador y
 * Conversaciones). Las conversaciones quedan aisladas por tenantId.
 */
export async function getOrCreateConversation(tenantId: string, phone: string, clientId?: string | null) {
  const db = tenantDb(tenantId);
  let conv = await db.waConversation.findFirst({ where: { phone } });
  if (!conv) {
    try {
      conv = await db.waConversation.create({ data: { tenantId, phone, clientId: clientId ?? undefined } });
    } catch (e) {
      // Dos mensajes reales y distintos del MISMO teléfono nuevo llegando casi
      // a la vez (p.ej. "Hola" y "Quiero cita" con segundos de diferencia, o
      // dos entregas de webhook procesándose en paralelo) pueden ver ambos
      // `!conv` antes de que ninguno confirme su create() — la constraint
      // única (tenantId,phone) rechaza al segundo. En vez de perder ESE
      // mensaje (la excepción subiría sin control), releer la fila que la
      // otra petición ya creó y seguir con ella.
      if (isUniqueViolation(e)) {
        conv = await db.waConversation.findFirst({ where: { phone } });
        if (!conv) throw e; // no debería pasar; no ocultar un fallo genuino
      } else {
        throw e;
      }
    }
  }
  // Backfill de clientId: se aplica tanto si la conversación YA existía como
  // si se acaba de recuperar de la carrera de arriba (antes solo cubría el
  // primer caso — un perdedor de la carrera con clientId real perdía ese
  // dato en silencio, dejando la conversación sin cliente vinculado en el
  // panel hasta la siguiente llamada que sí pasara por esta rama).
  if (clientId && !conv.clientId) {
    await db.waConversation.updateMany({ where: { id: conv.id }, data: { clientId } });
    conv = { ...conv, clientId };
  }
  return conv;
}

// Despacha el envío real. Solo existe la API oficial de Meta: la conexión no
// oficial por QR (Baileys) se retiró por riesgo de bloqueo del número.
// Exportada para test (kill-switch por-tenant, ver test/wa-killswitch.test.ts).
export async function dispatchSend(tenantId: string, phone: string, body: string): Promise<void> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  // Kill-switch por barbería: si está pausada o de baja, no se transmite nada a
  // WhatsApp (defensa en profundidad: cubre bot, recordatorios y ofertas de hueco).
  if (tenant?.status === "paused" || tenant?.status === "churned") return;
  try {
    await sendViaMeta(tenantId, phone, body);
  } catch (e) {
    await recordIncident(tenantId, "wa_failed", `No salió un WhatsApp: ${explainMetaCode(metaCodeFrom(e))}`);
    throw e;
  }
}

async function sendViaMeta(tenantId: string, phone: string, body: string): Promise<void> {
  // Los negocios ficticios de la demo por sector envían con el número de la demo.
  const tenant = await waCredsFor(tenantId);
  const token = decryptSecret(tenant?.waAccessToken);
  const phoneId = tenant?.waPhoneNumberId;
  if (!token || !phoneId) return; // sin credenciales: solo dev (no se envía a Meta) — esto NO es un fallo
  // Ni el rechazo de fetch (red) ni una respuesta no-2xx de Meta (p.ej. 400
  // /131047 "fuera de la ventana de 24h" sin plantilla) se atrapan aquí: deben
  // PROPAGARSE hasta el llamador. Antes se tragaban con un console.error, lo
  // que dejaba a dispatchSend/sendWa creyendo que el envío había ido bien
  // aunque el cliente nunca recibiera nada — y con eso, ningún llamador
  // (cron.ts, waitlist.ts) podía reaccionar (revertir un flag, reintentar).
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ messaging_product: "whatsapp", to: phone.replace(/[^\d]/g, ""), type: "text", text: { body } }),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Meta WhatsApp send failed (${res.status}): ${errBody.slice(0, 500)}`);
  }
}

/**
 * Envío por PLANTILLA aprobada de Meta (HSM): la única vía para alcanzar a un
 * cliente FUERA de su ventana de 24h (una oferta de hueco en frío, el resumen
 * diario al dueño...). `templateName` debe coincidir EXACTO con el nombre
 * aprobado en WhatsApp Manager y `params` con sus variables {{1}}..{{n}}.
 * `renderedBody` es la versión legible que se guarda en la conversación.
 */
export async function sendWaTemplate(
  tenantId: string,
  phone: string,
  templateName: string,
  params: string[],
  renderedBody: string,
  opts: { meta?: Record<string, unknown>; clientId?: string | null } = {}
) {
  const db = tenantDb(tenantId);
  const conv = await getOrCreateConversation(tenantId, phone, opts.clientId);
  const tenantStatus = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (tenantStatus?.status === "paused" || tenantStatus?.status === "churned") return conv;

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waAccessToken: true, waPhoneNumberId: true } });
  const token = decryptSecret(tenant?.waAccessToken);
  const phoneId = tenant?.waPhoneNumberId;
  if (token && phoneId) {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone.replace(/[^\d]/g, ""),
        type: "template",
        template: {
          name: templateName,
          language: { code: "es" },
          components: params.length ? [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p })) }] : [],
        },
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const err = new Error(`Meta WhatsApp template send failed (${res.status}): ${errBody.slice(0, 500)}`);
      await recordIncident(tenantId, "wa_failed", `No salió la plantilla «${templateName}»: ${explainMetaCode(metaCodeFrom(err))}`);
      throw err;
    }
  }
  await db.waMessage.create({
    data: { tenantId, conversationId: conv.id, direction: "out", body: renderedBody, kind: "template", meta: JSON.stringify({ ...(opts.meta || {}), templateName }) },
  });
  await db.waConversation.updateMany({ where: { id: conv.id }, data: { lastMessageAt: new Date() } });
  return conv;
}

export async function sendWa(
  tenantId: string,
  phone: string,
  body: string,
  opts: { kind?: string; meta?: Record<string, unknown>; clientId?: string | null } = {}
) {
  const db = tenantDb(tenantId);
  const conv = await getOrCreateConversation(tenantId, phone, opts.clientId);
  // Lo que se envía y lo que se guarda es lo mismo, ya en formato WhatsApp.
  body = toWhatsAppFormat(body);

  // Kill-switch por-tenant: mismo criterio que dispatchSend, comprobado AQUÍ
  // también para que un tenant pausado/de baja no genere un WaMessage 'out'
  // fantasma (ni actualice lastMessageAt) — "no se intentó nada" no debe
  // registrarse como "se envió". Redundante con el chequeo interno de
  // dispatchSend a propósito: ese existe para bloquear el envío real en sí;
  // este existe para que sendWa sepa, ANTES de decidir persistir, que no va
  // a haber ningún intento real que registrar.
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (tenant?.status === "paused" || tenant?.status === "churned") return conv;

  // El intento real va PRIMERO: si dispatchSend lanza (D1), no se crea ningún
  // WaMessage 'out'. Antes se creaba la fila ANTES de intentar el envío —
  // "registrado" no significaba "enviado" — así que cada reintento automático
  // tras un fallo real (cron.ts/waitlist.ts, ahora posibles gracias a D1)
  // acumulaba una fila 'out' fantasma idéntica por cada intento fallido,
  // visible en el panel de Conversaciones como si el cliente ya hubiera sido
  // avisado (y pisando lastMessageAt en cada fallo, subiendo la conversación
  // al principio de la lista sin motivo real).
  await dispatchSend(tenantId, phone, body);
  await db.waMessage.create({
    data: { tenantId, conversationId: conv.id, direction: "out", body, kind: opts.kind || "text", meta: JSON.stringify(opts.meta || {}) },
  });
  await db.waConversation.updateMany({ where: { id: conv.id }, data: { lastMessageAt: new Date() } });
  return conv;
}

/**
 * Persiste un mensaje entrante. Si `waMessageId` viene informado (webhook real
 * de Meta) y ya existe una fila con ese mismo ID -> devuelve `null` sin tocar
 * nada más: es un reintento de entrega del MISMO evento (Meta reintenta si no
 * recibe 200 a tiempo), no un mensaje nuevo. El punto de idempotencia es la
 * constraint única de BD en el propio `create()` (no un "existe -> si/no"
 * previo), porque un pre-check tendría una ventana de carrera entre dos
 * entregas casi simultáneas del mismo webhook.
 */
export async function recordIncoming(tenantId: string, phone: string, body: string, clientId?: string | null, waMessageId?: string | null) {
  const db = tenantDb(tenantId);
  const conv = await getOrCreateConversation(tenantId, phone, clientId);
  try {
    await db.waMessage.create({ data: { tenantId, conversationId: conv.id, direction: "in", body, ...(waMessageId ? { waMessageId } : {}) } });
  } catch (e) {
    if (waMessageId && isUniqueViolation(e)) return null;
    throw e;
  }
  await db.waConversation.updateMany({ where: { id: conv.id }, data: { lastMessageAt: new Date(), unread: { increment: 1 } } });
  return conv;
}
