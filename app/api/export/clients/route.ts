// Exportación CSV de clientes (owner): sus datos son suyos, siempre.
import { NextResponse } from "next/server";
import { getTenantContextStrict } from "@/lib/ctx";
import { hasRole } from "@/lib/rbac";
import { rateLimit } from "@/lib/ratelimit";
import type { Role } from "@/lib/constants";
import { csvCell } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getTenantContextStrict().catch(() => null);
  if (!ctx) return new NextResponse("unauthorized", { status: 401 });
  const { db, session, tenant } = ctx;
  if (!hasRole(session.role as Role, "owner")) return new NextResponse("forbidden", { status: 403 });
  const rl = rateLimit(`export:${tenant.id}`, 5, 10 * 60_000);
  if (!rl.ok) return new NextResponse("rate limited", { status: 429 });

  const clients = await db.client.findMany({ orderBy: { name: "asc" } });
  const header = ["Nombre", "Teléfono", "Email", "Visitas", "Gastado (€)", "No-shows", "VIP", "Bloqueado", "Notas", "Alta"];
  const rows = clients.map((c) =>
    [
      csvCell(c.name), csvCell(c.phone), csvCell(c.email),
      c.visits, (c.totalSpentCents / 100).toFixed(2), c.noShows,
      c.vip ? "sí" : "no", c.blocked ? "sí" : "no",
      csvCell(c.notes), c.createdAt.toISOString().slice(0, 10),
    ].join(";")
  );
  const csv = "﻿" + [header.join(";"), ...rows].join("\n"); // BOM para Excel ES

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientes-${tenant.slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
