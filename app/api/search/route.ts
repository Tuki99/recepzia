// Buscador global del panel (⌘K): clientes, citas próximas, servicios y páginas.
import { NextResponse } from "next/server";
import { getTenantContextStrict, requireUser } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { tenantPerms } from "@/lib/rbac";
import { rateLimit } from "@/lib/ratelimit";
import { clientAgendaScope, clientSearchWhere, isOwnAgendaBarber } from "@/lib/client-privacy";
import { fmtDateShort, fmtTime, type Role } from "@/lib/constants";
import { verticalOf } from "@/lib/vertical";

export const dynamic = "force-dynamic";

interface Hit { group: string; label: string; sub?: string; href: string }

const PAGES: { label: string; href: string; ownerOnly?: boolean }[] = [
  { label: "Agenda", href: "/dashboard" },
  { label: "Calendario", href: "/dashboard/calendar" },
  { label: "Reservas", href: "/dashboard/bookings" },
  { label: "Nueva reserva", href: "/dashboard/bookings/new" },
  { label: "Clientes", href: "/dashboard/clients" },
  { label: "Asistente IA", href: "/dashboard/asistente" },
  { label: "Servicios", href: "/dashboard/services", ownerOnly: true },
  { label: "Lista de espera", href: "/dashboard/waitlist", ownerOnly: true },
  { label: "WhatsApp", href: "/dashboard/whatsapp", ownerOnly: true },
  { label: "Métricas", href: "/dashboard/metrics" },
  { label: "Ingresos", href: "/dashboard/revenue", ownerOnly: true },
  { label: "Ajustes", href: "/dashboard/settings", ownerOnly: true },
];

const ADMIN_PAGES: { label: string; href: string }[] = [
  { label: "Flota", href: "/admin" },
  { label: "Nuevo negocio", href: "/admin/new" },
  { label: "Leads", href: "/admin/leads" },
  { label: "Usuarios", href: "/admin/users" },
  { label: "Auditoría", href: "/admin/audit" },
  { label: "Estado del sistema", href: "/admin/system" },
  { label: "Ajustes del sistema", href: "/admin/settings" },
];

export async function GET(req: Request) {
  const ctx = await getTenantContextStrict().catch(() => null);
  if (!ctx) {
    // Admin sin tenant activo (orquestador): busca negocios de la flota y páginas admin.
    const session = await requireUser().catch(() => null);
    if (!session || session.role !== "admin") return NextResponse.json({ hits: [] }, { status: 401 });
    const rlA = rateLimit(`search:${session.sub}`, 60, 60_000);
    if (!rlA.ok) return NextResponse.json({ hits: [] }, { status: 429 });
    const qA = (new URL(req.url).searchParams.get("q") || "").trim();
    if (qA.length < 2) return NextResponse.json({ hits: [] });
    const hitsA: Hit[] = [];
    for (const p of ADMIN_PAGES) {
      if (p.label.toLowerCase().includes(qA.toLowerCase())) hitsA.push({ group: "Ir a", label: p.label, href: p.href });
    }
    const tenants = await prisma.tenant.findMany({
      where: { OR: [{ name: { contains: qA } }, { slug: { contains: qA.toLowerCase() } }, { city: { contains: qA } }] },
      take: 6,
      orderBy: { createdAt: "desc" },
    });
    for (const t of tenants) {
      hitsA.push({ group: "Negocios", label: t.name, sub: `${t.city || t.slug} · ${t.status}`, href: `/admin/tenants/${t.id}` });
    }
    return NextResponse.json({ hits: hitsA.slice(0, 12) });
  }
  const { db, session, tenant } = ctx;
  const rl = rateLimit(`search:${session.sub}`, 60, 60_000);
  if (!rl.ok) return NextResponse.json({ hits: [] }, { status: 429 });

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ hits: [] });

  const role = session.role as Role;
  const isOwner = role === "owner" || role === "admin";
  const perms = tenantPerms(tenant, role);
  const ownAgendaOnly = isOwnAgendaBarber(role, perms.seesAllCalendars);
  const agendaScope = clientAgendaScope(role, perms.seesAllCalendars, session.barberId);
  const vt = verticalOf(tenant);
  const hits: Hit[] = [];

  // Páginas del panel
  for (const p of PAGES) {
    if (p.ownerOnly && !isOwner) continue;
    const label = p.href === "/dashboard/staff" ? vt.staffPlural : p.label;
    if (label.toLowerCase().includes(q.toLowerCase())) hits.push({ group: "Ir a", label, href: p.href });
  }
  if (isOwner && vt.staffPlural.toLowerCase().includes(q.toLowerCase())) {
    hits.push({ group: "Ir a", label: vt.staffPlural, href: "/dashboard/staff" });
  }

  // Sin permiso de teléfonos, buscar por phone sería un oráculo de identidad.
  // Sin agenda global, el propio resultado también queda limitado a clientes
  // con al menos una cita del barbero que consulta.
  const clients = await db.client.findMany({
    where: { ...agendaScope, ...clientSearchWhere(q, perms.seesPhones) },
    take: 5,
    // Sin agenda global, no ordenar por visitas acumuladas del negocio.
    orderBy: ownAgendaOnly ? { name: "asc" } : { visits: "desc" },
  });
  for (const c of clients) {
    hits.push({
      group: "Clientes",
      label: c.name,
      sub: perms.seesPhones ? c.phone : ownAgendaOnly ? "Cliente de tu agenda" : `${c.visits} visitas`,
      href: `/dashboard/clients/${c.id}`,
    });
  }

  // Citas próximas de esos clientes
  if (clients.length) {
    const bookings = await db.booking.findMany({
      where: {
        clientId: { in: clients.map((c) => c.id) },
        startAt: { gte: new Date() },
        status: { in: ["pending", "confirmed"] },
        ...(role === "barber" && !perms.seesAllCalendars ? { barberId: session.barberId || "__sin_vincular__" } : {}),
      },
      include: { client: true, service: true },
      take: 3,
      orderBy: { startAt: "asc" },
    });
    for (const b of bookings) {
      hits.push({
        group: "Citas próximas",
        label: `${b.client.name} · ${b.service.name}`,
        sub: `${fmtDateShort(b.startAt)} ${fmtTime(b.startAt)}`,
        href: `/dashboard?date=${b.startAt.toISOString().slice(0, 10)}`,
      });
    }
  }

  // Servicios (owner)
  if (isOwner) {
    const services = await db.service.findMany({ where: { name: { contains: q }, active: true }, take: 3 });
    for (const s of services) hits.push({ group: "Servicios", label: s.name, sub: `${s.durationMin} min`, href: "/dashboard/services" });
  }

  return NextResponse.json({ hits: hits.slice(0, 14) });
}
