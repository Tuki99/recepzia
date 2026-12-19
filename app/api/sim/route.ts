import { toWhatsAppFormat } from "@/lib/wa/format";
import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import type { Role } from "@/lib/constants";
import { rateLimit } from "@/lib/ratelimit";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

const SIM_PHONE = "+34600111222";

export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // El simulador crea y cancela reservas REALES del tenant: solo dueño/admin.
  if (!hasRole(session.role as Role, "owner")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ error: "no-tenant" }, { status: 400 });
  const rl = rateLimit(`sim:${tenantId}`, 30, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  const db = tenantDb(tenantId);

  const { phone, text, reset } = await req.json();
  const num = normalizePhone((phone as string) || SIM_PHONE);

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true, waConnected: true } });
  // Con WhatsApp real conectado, hablar "como" otro teléfono haría que el bot
  // le enviara mensajes de verdad, y reiniciar borraría su conversación real:
  // solo se permite el teléfono de prueba.
  if (tenant?.waConnected && num !== normalizePhone(SIM_PHONE)) {
    return NextResponse.json({ error: "sim-phone-only" }, { status: 403 });
  }

  if (reset) {
    const conv = await db.waConversation.findFirst({ where: { phone: num } });
    if (conv) {
      await db.waMessage.deleteMany({ where: { conversationId: conv.id } });
      await db.waConversation.updateMany({ where: { id: conv.id }, data: { state: "IDLE", context: "{}", botPaused: false } });
    }
    return NextResponse.json({ ok: true });
  }

  if (!text || !text.trim()) return NextResponse.json({ error: "empty" }, { status: 400 });
  // Mismo kill-switch que el webhook real: un tenant pausado/de baja no debe
  // poder seguir creando/cancelando citas reales, ni siquiera desde el simulador.
  if (tenant?.status === "paused" || tenant?.status === "churned") {
    return NextResponse.json({ error: "tenant-paused" }, { status: 409 });
  }
  // Las pruebas del simulador no gastan cupo del plan.
  const { replies } = await handleIncomingMessage(tenantId, num, text.trim(), { simulated: true });
  // El simulador enseña lo mismo que llegaría al WhatsApp del cliente.
  return NextResponse.json({ replies: replies.map((r) => (typeof r === "string" ? toWhatsAppFormat(r) : r)) });
}

export async function GET(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Las conversaciones contienen teléfonos y mensajes de clientes. El GET
  // debe tener la misma frontera que el POST del simulador.
  if (!hasRole(session.role as Role, "owner")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ messages: [], state: "IDLE" });
  const db = tenantDb(tenantId);

  const { searchParams } = new URL(req.url);
  const phone = normalizePhone(searchParams.get("phone") || "+34600111222");
  const conv = await db.waConversation.findFirst({ where: { phone }, include: { messages: { orderBy: { createdAt: "asc" }, take: 100 } } });
  return NextResponse.json({ messages: conv?.messages.map((m) => ({ direction: m.direction, body: m.body, at: m.createdAt })) ?? [], state: conv?.state ?? "IDLE" });
}
