import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { tenantPerms } from "@/lib/rbac";
import { getTenant } from "@/lib/tenant";
import { tenantDb } from "@/lib/tenant-db";
import { askAssistant, type ChatTurn } from "@/lib/ai/assistant";
import { rateLimit } from "@/lib/ratelimit";
import type { Role } from "@/lib/constants";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const assistantRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(4000),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
      .max(8)
      .optional(),
    provider: z.enum(["openai", "ollama", "anthropic"]).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const role = session.role as Role;
  if (role !== "owner" && role !== "admin" && role !== "barber") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const rl = rateLimit(`assist:${session.sub}`, 20, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "rate-limited", answer: "Un momento — demasiadas consultas seguidas. Prueba en un minuto." }, { status: 429 });

  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ error: "no-tenant", answer: "Selecciona una barbería primero." }, { status: 400 });
  const tenant = await getTenant(tenantId);
  if (!tenant) return NextResponse.json({ error: "no-tenant" }, { status: 400 });

  // El alcance del profesional se deriva de su sesión revalidada. No se acepta
  // tenant, barberId ni permisos desde el navegador o desde el modelo.
  let barberName: string | undefined;
  if (role === "barber") {
    if (!session.barberId) return NextResponse.json({ error: "barber-profile-required" }, { status: 403 });
    const barber = await tenantDb(tenantId).barber.findFirst({
      where: { id: session.barberId, active: true },
      select: { id: true, name: true },
    });
    if (!barber) return NextResponse.json({ error: "barber-profile-required" }, { status: 403 });
    barberName = barber.name;
  }

  let body: z.infer<typeof assistantRequestSchema>;
  try {
    const parsed = assistantRequestSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const question = body.question;
  const perms = tenantPerms(tenant, role);

  try {
    const result = await askAssistant(
      question,
      body.history || [],
      {
        role,
        actor: session.email,
        tenantId,
        tenantName: tenant.name,
        userId: session.sub,
        db: tenantDb(tenantId),
        barberId: role === "barber" ? session.barberId : null,
        barberName,
        canSeeClientPhones: perms.seesPhones,
        canSeeRevenue: perms.seesRevenue,
        canEditClients: perms.canEditClients,
      },
      // Solo el administrador de Recepzia puede forzar proveedor; dueños y
      // barberos usan el que decide la configuración del servidor.
      { provider: role === "admin" ? body.provider : undefined }
    );
    return NextResponse.json(result);
  } catch (e) {
    console.error("assistant error", e);
    return NextResponse.json({ answer: "Ha habido un error consultando los datos. Inténtalo de nuevo.", usedTools: [], error: true }, { status: 200 });
  }
}
