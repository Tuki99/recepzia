import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Avatar, Icon, Badge } from "@/components/ui";
import { AddWaitlistForm, RemoveWaitlistButton } from "@/components/waitlist/WaitlistControls";
import { fmtDateShort, fmtTime } from "@/lib/constants";

export default async function WaitlistPage() {
  const { db } = await requireRoleInTenant("owner");
  const [rows, services, barbers] = await Promise.all([
    db.waitlist.findMany({
      where: { status: { in: ["waiting", "offered"] } },
      include: { client: true, service: true, barber: true },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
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
          <div style={{ padding: 32, color: "var(--fg-2)", textAlign: "center" }}>
            Nadie en la lista de espera todavía. Cuando el bot no encuentre huecos, apuntará aquí a los clientes automáticamente.
          </div>
        )}
        {rows.map((r) => (
          <div key={r.id} className="ruby-conv" style={{ alignItems: "center" }}>
            <Avatar name={r.client.name} size={38} />
            <div className="ruby-conv-main">
              <div className="ruby-conv-top">
                <span className="ruby-conv-name">{r.client.name}</span>
                {r.status === "offered" && <Badge color="gold" size="sm"><Icon name="bell" size={11} /> Oferta enviada</Badge>}
              </div>
              <div className="ruby-conv-preview">
                {r.service.name} · {r.barber ? r.barber.name.split(" ")[0] : "cualquier barbero"}
                {r.offeredBookingSlot && ` · ofertado ${fmtDateShort(r.offeredBookingSlot)} ${fmtTime(r.offeredBookingSlot)}`}
              </div>
            </div>
            <RemoveWaitlistButton id={r.id} />
          </div>
        ))}
      </div>
    </div>
  );
}
