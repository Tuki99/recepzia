import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Salud del servicio (para monitorización / disponibilidad).
export async function GET() {
  try {
    const tenants = await prisma.tenant.count();
    return NextResponse.json({ ok: true, db: "up", tenants, ts: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, db: "down" }, { status: 503 });
  }
}
