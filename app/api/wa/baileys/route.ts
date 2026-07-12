import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import { connectTenant, getStatus, logoutTenant } from "@/lib/wa/baileys";
import type { Role } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasRole(session.role as Role, "owner")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ error: "no-tenant" }, { status: 400 });

  const { action } = await req.json().catch(() => ({ action: "status" }));

  if (action === "connect") {
    await prisma.tenant.update({ where: { id: tenantId }, data: { waDriver: "baileys" } });
    const s = await connectTenant(tenantId);
    return NextResponse.json(s);
  }
  if (action === "logout") {
    await logoutTenant(tenantId);
    return NextResponse.json({ status: "disconnected", qr: null });
  }
  // status (por defecto)
  return NextResponse.json(getStatus(tenantId));
}
