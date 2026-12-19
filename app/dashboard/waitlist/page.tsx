import Link from "next/link";
import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Avatar, Icon, Badge, EmptyState } from "@/components/ui";
import { AddWaitlistForm, RemoveWaitlistButton, PriorityButton } from "@/components/waitlist/WaitlistControls";
import { fmtDateShort, fmtTime } from "@/lib/constants";

export default async function WaitlistPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const [rows, services, barbers] = await Promise.all([
    db.waitlist.findMany({
      where: { status: { in: ["waiting", "offered"] } },
      include: { client: true, service: true, barber: true },
      orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
    }),
    db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const waiting = rows.filter((r) => r.status === "waiting").length;
  const offered = rows.filter((r) => r.status === "offered").length;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Gestión"
        title="Lista de espera"
        sub={`${waiting} esperando hueco · ${offered} con oferta activa`}
        actions={
          <AddWaitlistForm
            services={services.map((s) => ({ id: s.id, name: s.name }))}
            barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
          />
        }
      />

      <div className="ruby-card">
        {rows.length === 0 && (
          <EmptyState title="Nadie esperando ahora mismo">
            Cuando {botName} no encuentre hueco para alguien, lo apuntará aquí y le ofrecerá el primer hueco que se libere. También puedes apuntar clientes a mano con «Apuntar cliente».
          </EmptyState>
        )}
        {rows.map((r) => (
          <div key={r.id} className="ruby-wl-row">
            <Avatar name={r.client.name} size={38} />
            <div className="ruby-wl-main">
              <div className="ruby-wl-top">
                <span className="ruby-conv-name">{r.client.name}</span>
                {r.priority > 0 && <Badge color="gold" size="sm"><Icon name="star" size={11} /> Priorizado</Badge>}
                {r.client.vip && <span className="ruby-vip-tag">VIP</span>}
                {r.status === "offered" && <Badge color="gold" size="sm"><Icon name="bell" size={11} /> Oferta enviada</Badge>}
              </div>
              <div className="ruby-wl-meta">
                {r.service.name} · {r.barber ? r.barber.name.split(" ")[0] : "cualquiera del equipo"}
                {` · ${r.client.visits} visitas`}
                {` · esperando desde ${fmtDateShort(r.createdAt)}`}
                {r.offeredBookingSlot && ` · ofertado ${fmtDateShort(r.offeredBookingSlot)} ${fmtTime(r.offeredBookingSlot)}`}
              </div>
            </div>
            <div className="ruby-wl-actions">
              <Link href={`/dashboard/bookings/new?wl=${r.id}`} className="ruby-btn ruby-btn-secondary ruby-btn-sm" title="Crear una cita para este cliente">
                <Icon name="plus" size={13} /> Dar cita
              </Link>
              <PriorityButton id={r.id} priority={r.priority} />
              <RemoveWaitlistButton id={r.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
