import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Avatar, Icon } from "@/components/ui";
import { WEEKDAYS_ABBR, minToHHMM } from "@/lib/constants";

export default async function StaffPage() {
  const { db } = await requireRoleInTenant("owner");
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const barbers = await db.barber.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    include: {
      services: { include: { service: true } },
      schedules: true,
      _count: { select: { bookings: true } },
    },
  });

  const monthCounts = await db.booking.groupBy({
    by: ["barberId"],
    _count: true,
    where: { startAt: { gte: monthStart }, status: { in: ["confirmed", "completed"] } },
  });
  const monthOf = (id: string) => monthCounts.find((m) => m.barberId === id)?._count || 0;

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Gestión" title="Barberos" sub={`${barbers.length} en plantilla`} />

      <div className="ruby-grid ruby-grid-2 ruby-stagger">
        {barbers.map((b) => {
          const byDay = new Map(b.schedules.map((s) => [s.weekday, s]));
          return (
            <div key={b.id} className="ruby-card">
              <div className="ruby-card-head">
                <div className="ruby-card-head-side">
                  <Avatar name={b.name} hue={b.hue} size={56} online={b.active} ring />
                  <div>
                    <h3 className="ruby-card-title" style={{ fontSize: 21 }}>{b.name}</h3>
                    <p className="ruby-card-sub">{b.title}</p>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="ruby-perf-rating" style={{ justifyContent: "flex-end" }}>
                    <Icon name="star" size={14} /> <span className="ruby-num">{b.rating.toFixed(1)}</span>
                  </div>
                  {b.commission > 0 && (
                    <div className="ruby-badge ruby-badge-gold ruby-badge-sm" style={{ marginTop: 6 }}>{b.commission}% comisión</div>
                  )}
                </div>
              </div>

              {/* Servicios */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "4px 0 16px" }}>
                {b.services.slice(0, 6).map((s) => (
                  <span key={s.serviceId} className="ruby-badge ruby-badge-muted ruby-badge-sm">{s.service.name}</span>
                ))}
              </div>

              {/* Horario semanal */}
              <div style={{ paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                <div style={{ fontSize: 10, color: "var(--fg-2)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Horario</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                    const sch = byDay.get(wd);
                    return (
                      <div key={wd} style={{ textAlign: "center" }}>
                        <div style={{ fontSize: 10, color: "var(--fg-2)", marginBottom: 5 }}>{WEEKDAYS_ABBR[wd]}</div>
                        <div
                          style={{
                            height: 30, borderRadius: 6,
                            background: sch ? b.color : "var(--bg-3)",
                            opacity: sch ? 0.85 : 0.4,
                            display: "grid", placeItems: "center",
                            fontSize: 8, color: sch ? "#fff" : "var(--fg-3)", fontWeight: 700, lineHeight: 1.1,
                          }}
                          title={sch ? `${minToHHMM(sch.startMin)}–${minToHHMM(sch.endMin)}` : "Libre"}
                        >
                          {sch ? minToHHMM(sch.startMin).slice(0, 2) : "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: 20, marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                <div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 24, color: "var(--fg-0)" }}>{monthOf(b.id)}</div>
                  <div style={{ fontSize: 10, color: "var(--fg-2)", textTransform: "uppercase", letterSpacing: "0.06em" }}>citas este mes</div>
                </div>
                <div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 24, color: "var(--gold)" }}>{b._count.bookings}</div>
                  <div style={{ fontSize: 10, color: "var(--fg-2)", textTransform: "uppercase", letterSpacing: "0.06em" }}>histórico</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
