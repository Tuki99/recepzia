import Link from "next/link";
import { redirect } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Icon } from "@/components/ui";
import NewBookingForm from "@/components/bookings/NewBookingForm";
import { verticalOf } from "@/lib/vertical";
import { hasRole, tenantPerms } from "@/lib/rbac";
import type { Role } from "@/lib/constants";
import { waitlistBookingInitial } from "@/lib/client-privacy";

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ wl?: string; client?: string; barber?: string; date?: string; time?: string }> }) {
  const { db, tenant, session } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  if (!perms.canCreateBookings) redirect("/dashboard/bookings");
  const v = verticalOf(tenant);
  const { wl, client, barber: barberParam, date: dateParam, time: timeParam } = await searchParams;
  // Desde un hueco libre de la agenda (?barber=&date=&time=): solo formatos válidos.
  const slotPrefill = {
    ...(dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? { date: dateParam } : {}),
    ...(timeParam && /^\d{2}:\d{2}$/.test(timeParam) ? { time: timeParam } : {}),
  };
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
  const base = wlRow
    ? waitlistBookingInitial(wlRow)
    : clientRow
      ? { clientId: clientRow.id, clientName: clientRow.name }
      : {};
  // El barbero del hueco solo se acepta si es uno de los que este usuario puede usar.
  const slotBarber = barberParam && barbers.some((b) => b.id === barberParam) ? { barberId: barberParam } : {};
  const merged = { ...base, ...slotBarber, ...slotPrefill };
  const initial = Object.keys(merged).length ? merged : undefined;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Agenda"
        title="Nueva cita"
        sub={
          wlRow
            ? `Dando cita a ${wlRow.client.name} (desde la lista de espera)`
            : clientRow
              ? `Dando cita a ${clientRow.name}`
              : slotPrefill.time
                ? `Hueco libre del ${slotPrefill.date?.split("-").reverse().slice(0, 2).join("/")} a las ${slotPrefill.time}`
                : "Crea una cita manualmente"
        }
        actions={
          <Link href={slotPrefill.date ? `/dashboard/calendar?view=day&date=${slotPrefill.date}` : "/dashboard/calendar"} className="ruby-btn ruby-btn-ghost">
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
