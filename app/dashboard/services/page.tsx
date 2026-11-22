import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Avatar, Icon, EmptyState } from "@/components/ui";
import { ToggleServiceButton, NewServiceForm } from "@/components/services/ServiceControls";
import { eur } from "@/lib/constants";
import { operationalColor } from "@/lib/brand";

export default async function ServicesPage() {
  const { db } = await requireRoleInTenant("owner");
  const services = await db.service.findMany({
    include: { barbers: { include: { barber: true } } },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Gestión"
        title="Servicios"
        sub={`${services.filter((s) => s.active).length} activos de ${services.length}`}
        actions={<NewServiceForm />}
      />

      {services.length === 0 && (
        <div className="ruby-card">
          <EmptyState image={null} icon="scissors" title="Aún no hay servicios">
            Crea el primero (corte, barba, tinte…) para que Ruby pueda ofrecerlo y agendar por WhatsApp.
          </EmptyState>
        </div>
      )}
      <div className="ruby-grid ruby-grid-3 ruby-stagger">
        {services.map((s) => (
          <div key={s.id} className="ruby-card" style={{ opacity: s.active ? 1 : 0.55 }}>
            <div className="ruby-card-head">
              <div className="ruby-card-head-side">
                <div style={{ width: 12, height: 44, borderRadius: 6, background: operationalColor(s.color) }} />
                <div>
                  <h3 className="ruby-card-title" style={{ fontSize: 19 }}>{s.name}</h3>
                  <p className="ruby-card-sub">{s.category}</p>
                </div>
              </div>
              <ToggleServiceButton id={s.id} active={s.active} />
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, margin: "8px 0 14px" }}>
              <span style={{ fontFamily: "var(--font-display)", fontSize: 34, color: "var(--gold-text)" }}>€{eur(s.priceCents)}</span>
              <span className="ruby-badge ruby-badge-muted"><Icon name="clock" size={12} /> {s.durationMin} min</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              <span style={{ fontSize: 11, color: "var(--fg-2)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Lo hacen</span>
              <div style={{ display: "flex", marginLeft: 4 }}>
                {s.barbers.slice(0, 5).map((bs, i) => (
                  <div key={bs.barberId} style={{ marginLeft: i ? -8 : 0 }}>
                    <Avatar name={bs.barber.name} hue={bs.barber.hue} size={26} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
