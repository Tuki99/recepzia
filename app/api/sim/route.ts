import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ error: "no-tenant" }, { status: 400 });
  const db = tenantDb(tenantId);

  const { phone, text, reset } = await req.json();
  const num = normalizePhone((phone as string) || "+34600111222");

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
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
  if (tenant?.status === "paused" || tenant?.status === "churned") {
    return NextResponse.json({ error: "tenant-paused" }, { status: 409 });
  }
  const { replies } = await handleIncomingMessage(tenantId, num, text.trim());
  return NextResponse.json({ replies });
}

export async function GET(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ messages: [], state: "IDLE" });
  const db = tenantDb(tenantId);

  const { searchParams } = new URL(req.url);
  const phone = normalizePhone(searchParams.get("phone") || "+34600111222");
  const conv = await db.waConversation.findFirst({ where: { phone }, include: { messages: { orderBy: { createdAt: "asc" }, take: 100 } } });
  return NextResponse.json({ messages: conv?.messages.map((m) => ({ direction: m.direction, body: m.body, at: m.createdAt })) ?? [], state: conv?.state ?? "IDLE" });
}
