import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Icon } from "@/components/ui";
import NewBookingForm from "@/components/bookings/NewBookingForm";

export default async function NewBookingPage() {
  const { db } = await requireTenantContext();
  const [services, barbers] = await Promise.all([
    db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, include: { services: true } }),
  ]);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Reservas"
        title="Nueva reserva"
        sub="Crea una cita manualmente"
        actions={
          <Link href="/dashboard/bookings" className="ruby-btn ruby-btn-ghost">
            <Icon name="chevronL" size={15} /> Volver
          </Link>
        }
      />
      <NewBookingForm
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, priceCents: s.priceCents }))}
        barbers={barbers.map((b) => ({ id: b.id, name: b.name, color: b.color, serviceIds: b.services.map((x) => x.serviceId) }))}
      />
    </div>
  );
}
