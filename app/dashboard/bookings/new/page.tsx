import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Icon } from "@/components/ui";
import NewBookingForm from "@/components/bookings/NewBookingForm";
import { verticalOf } from "@/lib/vertical";
import { hasRole, tenantPerms } from "@/lib/rbac";
import type { Role } from "@/lib/constants";
import { waitlistBookingInitial } from "@/lib/client-privacy";

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ wl?: string; client?: string }> }) {
  const { db, tenant, session } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  if (!perms.canCreateBookings) redirect("/dashboard/bookings");
  const v = verticalOf(tenant);
  const { wl, client } = await searchParams;
  const canManageWaitlist = hasRole(role, "owner");
  // Llegada desde la lista de espera: precargar cliente/servicio/barbero
  const wlRow = wl && canManageWaitlist
    ? await db.waitlist.findFirst({
        where: { id: wl, status: { in: ["waiting", "offered"] } },
        select: {
          serviceId: true,
          barberId: true,
          client: { select: { id: true, name: true } },
        },
      })
    : null;
  const clientRow =
    !wlRow && client
      ? await db.client.findFirst({
          where: { id: client },
          select: { id: true, name: true },
        })
      : null;
  const [services, barbers] = await Promise.all([
    db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.barber.findMany({
      where: {
        active: true,
        ...(role === "barber" && !perms.seesAllCalendars
          ? { id: session.barberId ?? "__sin-profesional__" }
          : {}),
      },
      orderBy: { sortOrder: "asc" },
      include: { services: true },
    }),
  ]);
  const initial = wlRow
    ? waitlistBookingInitial(wlRow)
    : clientRow
      ? { clientId: clientRow.id, clientName: clientRow.name }
      : undefined;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Reservas"
        title="Nueva reserva"
        sub={
          wlRow
            ? `Dando cita a ${wlRow.client.name} (desde la lista de espera)`
            : clientRow
              ? `Dando cita a ${clientRow.name}`
              : "Crea una cita manualmente"
        }
        actions={
          <Link href="/dashboard/bookings" className="ruby-btn ruby-btn-ghost">
            <Icon name="chevronL" size={15} /> Volver
          </Link>
        }
      />
      <NewBookingForm
        staffLabel={v.staffSingular}
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, priceCents: s.priceCents }))}
        barbers={barbers.map((b) => ({ id: b.id, name: b.name, color: b.color, serviceIds: b.services.map((x) => x.serviceId) }))}
        initial={initial}
      />
    </div>
  );
}
