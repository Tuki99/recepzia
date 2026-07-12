import { NextResponse } from "next/server";
import { getValidSession, getActiveTenantId } from "@/lib/auth";
import { hasRole } from "@/lib/rbac";
import { getTenant } from "@/lib/tenant";
import { tenantDb } from "@/lib/tenant-db";
import { askAssistant, type ChatTurn } from "@/lib/ai/assistant";
import type { Role } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await getValidSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasRole(session.role as Role, "owner")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const tenantId = await getActiveTenantId(session);
  if (!tenantId) return NextResponse.json({ error: "no-tenant", answer: "Selecciona una barbería primero." }, { status: 400 });
  const tenant = await getTenant(tenantId);
  if (!tenant) return NextResponse.json({ error: "no-tenant" }, { status: 400 });

  let body: { question?: string; history?: ChatTurn[]; provider?: "openai" | "ollama" | "anthropic" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const question = (body.question || "").trim();
  if (!question) return NextResponse.json({ error: "empty" }, { status: 400 });

  try {
    const result = await askAssistant(
      question,
      body.history || [],
      { role: session.role, actor: session.email, tenantId, tenantName: tenant.name, db: tenantDb(tenantId) },
      { provider: body.provider }
    );
    return NextResponse.json(result);
  } catch (e) {
    console.error("assistant error", e);
    return NextResponse.json({ answer: "Ha habido un error consultando los datos. Inténtalo de nuevo.", usedTools: [], error: true }, { status: 200 });
  }
}
