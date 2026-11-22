import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Salud del servicio (para monitorización / disponibilidad).
export async function GET() {
  try {
    // Sonda mínima: el número de tenants es un dato interno de negocio y no
    // debe figurar en un endpoint público de disponibilidad.
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up", ts: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, db: "down" }, { status: 503 });
  }
}
