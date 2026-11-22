import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { tenantPerms } from "@/lib/rbac";
import { getTenant } from "@/lib/tenant";
import { tenantDb } from "@/lib/tenant-db";
import { rateLimit } from "@/lib/ratelimit";
import { executeProposal, summarizeResult } from "@/lib/ai/actions";
import type { Role } from "@/lib/constants";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(20).max(8000) }).strict();

/**
 * Ejecuta un cambio que Ruby propuso y el usuario acaba de confirmar con el
 * botón. Sesión, negocio y permisos salen del servidor; del navegador solo
 * llega el token firmado (de un solo uso, caduca a los 10 minutos).
 */
export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ ok: false, error: "Sesión caducada. Vuelve a entrar." }, { status: 401 });
  const role = session.role as Role;
  if (role !== "owner" && role !== "admin") return NextResponse.json({ ok: false, error: "Solo el dueño puede confirmar cambios." }, { status: 403 });
  const rl = rateLimit(`assist-exec:${session.sub}`, 30, 60_000);
  if (!rl.ok) return NextResponse.json({ ok: false, error: "Demasiadas confirmaciones seguidas. Espera un minuto." }, { status: 429 });

  const tenantId = await getActiveTenantId(session);
  const tenant = tenantId ? await getTenant(tenantId) : null;
  if (!tenantId || !tenant) return NextResponse.json({ ok: false, error: "Selecciona un negocio primero." }, { status: 400 });

  let token: string;
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ ok: false, error: "Petición no válida." }, { status: 400 });
    token = parsed.data.token;
  } catch {
    return NextResponse.json({ ok: false, error: "Petición no válida." }, { status: 400 });
  }

  const perms = tenantPerms(tenant, role);
  const res = await executeProposal(token, { tenantId, userId: session.sub }, {
    role,
    actor: session.email,
    tenantId,
    db: tenantDb(tenantId),
    barberId: null,
    canSeeClientPhones: perms.seesPhones,
    canSeeRevenue: perms.seesRevenue,
    canEditClients: perms.canEditClients,
  });

  if (!res.ok) {
    return NextResponse.json({ ok: false, error: res.error, detail: res.result ? summarizeResult(res.result) : undefined });
  }
  for (const p of ["/dashboard", "/dashboard/calendar", "/dashboard/bookings", "/dashboard/clients", "/dashboard/waitlist", "/dashboard/services", "/dashboard/staff", "/dashboard/settings"]) {
    revalidatePath(p);
  }
  return NextResponse.json({ ok: true, title: res.title, message: summarizeResult(res.result) });
}
