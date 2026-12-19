import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { failUndeliveredOffer } from "@/lib/waitlist";
import { extractIncomingText, extractIncomingMedia, type MetaIncomingMessage } from "@/lib/wa/parseIncoming";
import { handleIncomingMedia } from "@/lib/bot/media";
import { decryptSecret } from "@/lib/crypto";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { recordIncident, explainMetaCode } from "@/lib/incidents";
import { isDemoHub } from "@/lib/demo-hub";
import { routeDemoMessage, routeDemoMedia } from "@/lib/bot/demo-router";

export const dynamic = "force-dynamic";

// Verificación del webhook. Cada barbería tiene su waVerifyToken.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token) {
    const tenant = await prisma.tenant.findFirst({ where: { waVerifyToken: token } });
    if (tenant) return new NextResponse(challenge || "", { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

function verifySignature(raw: string, signature: string | null, secret: string): boolean {
  if (!secret) {
    // Sin App Secret configurado: en desarrollo se permite (para probar sin
    // credenciales), pero en PRODUCCIÓN se rechaza — de lo contrario un tenant
    // sin secreto aceptaría webhooks sin firmar y cualquiera que conozca su
    // phone_number_id podría inyectar mensajes/reservas falsas (spoofing).
    return process.env.NODE_ENV !== "production";
  }
  if (!signature) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  try {
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length) return false; // timingSafeEqual exige misma longitud
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// Recepción de mensajes: se enruta al TENANT dueño del phone_number_id.
export async function POST(req: Request) {
  // Meta entrega TODO el tráfico multi-tenant desde pocas IPs: un 429 aquí
  // haría reintentar a Meta y, sostenido, desactivar la suscripción (recuperarla
  // exige tocar el App Dashboard a mano). El freno por IP queda solo para
  // tráfico SIN firma; lo firmado se verifica criptográficamente más abajo.
  const hasSignature = !!req.headers.get("x-hub-signature-256");
  if (!hasSignature) {
    const rl = rateLimit(`wawh:${clientIp(req.headers)}`, 60, 60_000);
    if (!rl.ok) return new NextResponse("rate limited", { status: 429, headers: { "Retry-After": String(rl.retryAfterS) } });
  }
  const raw = await req.text();
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new NextResponse("bad json", { status: 400 });
  }

  try {
    const entries = (payload as { entry?: unknown[] }).entry || [];
    for (const entry of entries) {
      const changes = (entry as { changes?: unknown[] }).changes || [];
      for (const change of changes) {
        const value = (
          change as {
            value?: {
              metadata?: { phone_number_id?: string };
              messages?: MetaIncomingMessage[];
              statuses?: { id?: string; status?: string; recipient_id?: string; errors?: { code?: number; title?: string; message?: string }[] }[];
            };
          }
        ).value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;
        // Identifica la barbería por su número
        const tenant = await prisma.tenant.findUnique({ where: { waPhoneNumberId: phoneNumberId } });
        if (!tenant) continue;
        // Firma con el secreto de ESA barbería
        if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), decryptSecret(tenant.waAppSecret))) continue;
        // Kill-switch por barbería: pausada o de baja → el bot no procesa ni
        // responde (corte de emergencia de una barbería entera, no chat a chat).
        if (tenant.status === "paused" || tenant.status === "churned") continue;
        // Número de la demo: reparte cada cliente al negocio ficticio de su sector.
        const demoHub = await isDemoHub(tenant.slug);
        for (const m of value?.messages || []) {
          // extractIncomingText traduce tanto texto normal como respuestas
          // interactivas (botón/lista) a texto plano — antes solo se leía
          // m.type==="text", así que un tap en un botón se perdía en silencio.
          const text = extractIncomingText(m);
          if (!text) {
            // Nota de voz, foto, vídeo o documento: antes se descartaban y el
            // cliente se quedaba sin respuesta.
            const media = extractIncomingMedia(m);
            if (!media) continue;
            try {
              if (demoHub) await routeDemoMedia(tenant.id, m.from, media, { waMessageId: m.id });
              else await handleIncomingMedia(tenant.id, m.from, media, { waMessageId: m.id });
            } catch (e) {
              console.error(`webhook: fallo procesando multimedia ${m.id ?? "(sin id)"} (tenant ${tenant.id})`, e);
            }
            continue;
          }
          // Aislado POR MENSAJE: Meta puede agrupar varios mensajes de
          // distintos clientes (incluso de distintos tenants, en distintos
          // `change`) en un mismo POST. D1 hizo que handleIncomingMessage
          // pueda lanzar de verdad ante un fallo real de envío (p.ej.
          // aceptar una oferta de lista de espera cuya confirmación falla) —
          // sin este try/catch aquí, esa excepción abortaría el resto de
          // mensajes/statuses/changes de ESTE MISMO payload, perdiendo
          // mensajes de otros clientes que nada tenían que ver con el fallo.
          try {
            if (demoHub) await routeDemoMessage(tenant.id, m.from, text, { waMessageId: m.id });
            else await handleIncomingMessage(tenant.id, m.from, text, { waMessageId: m.id });
          } catch (e) {
            console.error(`webhook: fallo procesando mensaje ${m.id ?? "(sin id)"} (tenant ${tenant.id})`, e);
          }
        }
        // Recibos de estado (enviado/entregado/leído/fallido) — antes se
        // ignoraban por completo. No se guarda un histórico por ahora (no hay
        // UI que lo consuma todavía), pero un fallo de entrega real queda
        // visible en los logs del servidor en vez de invisible del todo.
        // Aislado por status: un shape inesperado de un elemento no debe
        // impedir procesar el resto (statuses restantes, u otros changes).
        for (const s of value?.statuses || []) {
          try {
            if (s.status === "failed") {
              console.error(`webhook: Meta reporta fallo de entrega (tenant ${tenant.id}, wamid ${s.id})`, s.errors);
              await recordIncident(tenant.id, "wa_undelivered", `WhatsApp no entregado: ${explainMetaCode(s.errors?.[0]?.code)}`);
              // 131047 (fuera de ventana 24h) / 131026 (no entregable): si el
              // mensaje perdido era una oferta de hueco, la fila 'offered'
              // quedaría fantasma — expirar y pasar el hueco al siguiente.
              const undeliverable = (s.errors || []).some((e) => e.code === 131047 || e.code === 131026);
              if (undeliverable && s.recipient_id) {
                await failUndeliveredOffer(tenant.id, s.recipient_id).catch((e) =>
                  console.error(`webhook: fallo gestionando oferta no entregada (tenant ${tenant.id})`, e)
                );
              }
            }
          } catch (e) {
            console.error(`webhook: fallo procesando status (tenant ${tenant.id})`, e);
          }
        }
      }
    }
  } catch (e) {
    console.error("webhook error", e);
  }
  return NextResponse.json({ received: true });
}
