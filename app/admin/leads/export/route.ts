import { NextRequest } from "next/server";
import { getValidSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const COLS: { key: string; label: string }[] = [
  { key: "businessName", label: "Negocio" },
  { key: "vertical", label: "Vertical" },
  { key: "zone", label: "Zona" },
  { key: "city", label: "Ciudad" },
  { key: "address", label: "Dirección" },
  { key: "phone", label: "Teléfono" },
  { key: "email", label: "Email" },
  { key: "website", label: "Web" },
  { key: "instagram", label: "Instagram" },
  { key: "googleRating", label: "Rating" },
  { key: "googleReviews", label: "Reseñas" },
  { key: "hasOnlineBooking", label: "Reserva online" },
  { key: "bookingSystem", label: "Sistema reservas" },
  { key: "tier", label: "Tier" },
  { key: "score", label: "Score" },
  { key: "status", label: "Estado" },
  { key: "owner", label: "Responsable" },
  { key: "source", label: "Origen" },
  { key: "notes", label: "Notas" },
];

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "boolean" ? (v ? "Sí" : "No") : String(v);
  // Anti-inyección de fórmulas: una celda que empieza por = + - @ (o tab/CR) podría
  // ejecutarse al abrir el CSV en Excel/Sheets. La neutralizamos con un apóstrofo.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\n;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function csvFor(leads: Record<string, unknown>[]): string {
  const header = COLS.map((c) => c.label).join(",");
  const rows = leads.map((l) => COLS.map((c) => cell(l[c.key])).join(","));
  return "﻿" + [header, ...rows].join("\r\n"); // BOM para Excel
}

const csvHeaders = {
  "Content-Type": "text/csv; charset=utf-8",
  "Content-Disposition": `attachment; filename="leads-recepzia.csv"`,
};

// POST con { ids?: string[] } en el cuerpo → exporta exactamente la selección/filtro
// del cliente sin meter cientos de ids en la URL (que se rompería por longitud).
export async function POST(req: NextRequest) {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return new Response("No autorizado", { status: 401 });

  let ids: string[] | null = null;
  try {
    const body = await req.json();
    if (Array.isArray(body?.ids)) ids = body.ids.filter((x: unknown) => typeof x === "string" && x);
  } catch { /* sin cuerpo → exporta todo */ }

  const leads = await prisma.lead.findMany({
    where: ids ? { id: { in: ids } } : {},
    orderBy: [{ score: "desc" }, { businessName: "asc" }],
    take: 5000,
  });
  return new Response(csvFor(leads as unknown as Record<string, unknown>[]), { headers: csvHeaders });
}

// GET sin parámetros = exportar todo (cómodo para enlace directo / copia de seguridad).
export async function GET(req: NextRequest) {
  const session = await getValidSession();
  if (!session || session.role !== "admin") return new Response("No autorizado", { status: 401 });
  void req;
  const leads = await prisma.lead.findMany({ orderBy: [{ score: "desc" }, { businessName: "asc" }], take: 5000 });
  return new Response(csvFor(leads as unknown as Record<string, unknown>[]), { headers: csvHeaders });
}
