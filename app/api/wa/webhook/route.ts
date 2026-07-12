import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";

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
  if (!secret) return true; // sin secreto configurado (dev): no se valida
  if (!signature) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

// Recepción de mensajes: se enruta al TENANT dueño del phone_number_id.
export async function POST(req: Request) {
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
        const value = (change as { value?: { metadata?: { phone_number_id?: string }; messages?: { from: string; text?: { body: string }; type: string }[] } }).value;
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;
        // Identifica la barbería por su número
        const tenant = await prisma.tenant.findUnique({ where: { waPhoneNumberId: phoneNumberId } });
        if (!tenant) continue;
        // Firma con el secreto de ESA barbería
        if (!verifySignature(raw, req.headers.get("x-hub-signature-256"), tenant.waAppSecret)) continue;
        for (const m of value?.messages || []) {
          if (m.type === "text" && m.text?.body) {
            await handleIncomingMessage(tenant.id, m.from, m.text.body);
          }
        }
      }
    }
  } catch (e) {
    console.error("webhook error", e);
  }
  return NextResponse.json({ received: true });
}
