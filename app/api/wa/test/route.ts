import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { prisma } from "@/lib/db";
import type { Role } from "@/lib/constants";
import { decryptSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

// Valida las credenciales de WhatsApp del tenant contra la Graph API de Meta.
export async function POST() {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!hasRole(session.role as Role, "owner")) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ ok: false, error: "no-tenant" }, { status: 400 });

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waPhoneNumberId: true, waAccessToken: true } });
  const accessToken = decryptSecret(tenant?.waAccessToken);
  if (!tenant?.waPhoneNumberId || !accessToken) {
    return NextResponse.json({ ok: false, error: "Faltan el Phone Number ID o el token. Guárdalos primero." });
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${tenant.waPhoneNumberId}?fields=display_phone_number,verified_name,quality_rating`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: data?.error?.message || "Meta rechazó las credenciales" });
    }
    return NextResponse.json({ ok: true, number: data.display_phone_number, name: data.verified_name, quality: data.quality_rating });
  } catch (e) {
    return NextResponse.json({ ok: false, error: "No se pudo contactar con Meta: " + String(e).slice(0, 120) });
  }
}
