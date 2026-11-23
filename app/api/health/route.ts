import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Salud del servicio (para monitorización / disponibilidad).
export async function GET() {
  try {
    // Sonda mínima: el número de tenants es un dato interno de negocio y no
    // debe figurar en un endpoint público de disponibilidad.
    await prisma.$queryRaw`SELECT 1`;
    // El cron corre cada 5 min: si lleva más de 15 sin pasar, algo se ha parado
    // (para un monitor externo; no cambia el código de estado).
    const lastCron = await prisma.auditLog.findFirst({ where: { action: "cron.run" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    const cronMin = lastCron ? Math.round((Date.now() - lastCron.createdAt.getTime()) / 60_000) : null;
    return NextResponse.json({ ok: true, db: "up", cron: cronMin !== null && cronMin <= 15 ? "ok" : "late", ts: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, db: "down" }, { status: 503 });
  }
}
