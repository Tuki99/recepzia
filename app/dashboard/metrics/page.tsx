import { requireTenantContext } from "@/lib/ctx";
import { PageHead, StatTile, HBar, Icon } from "@/components/ui";
import BarChart from "@/components/metrics/BarChart";
import { eur, MONTHS_ABBR, type Role } from "@/lib/constants";

export default async function MetricsPage() {
  const { session, db, tenant } = await requireTenantContext();
  const role = session.role as Role;
  // "Barberos ven ingresos" (Ajustes): con el toggle OFF, el rol barbero no ve
  // cifras de facturación (sí sus citas y su actividad).
  const seesMoney = role !== "barber" || tenant.barberSeesRevenue;
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const barberFilter = role === "barber" ? { barberId: session.barberId || "__sin_vincular__" } : {};

  const [allRecent, services, statusCounts, recovered, monthStartBookings] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: sixMonthsAgo }, ...barberFilter },
      include: { service: true },
    }),
    db.service.findMany({ where: { active: true } }),
    db.booking.groupBy({ by: ["status"], _count: true, where: barberFilter }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, ...barberFilter } }),
    db.booking.findMany({
      where: { startAt: { gte: new Date(now.getFullYear(), now.getMonth(), 1) }, status: { in: ["confirmed", "completed"] }, ...barberFilter },
      select: { priceCents: true, source: true },
    }),
  ]);

  // Buckets mensuales (6 meses)
  const months: { label: string; count: number; revenue: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: MONTHS_ABBR[d.getMonth()], count: 0, revenue: 0 });
  }
  for (const b of allRecent) {
    const idx = (b.startAt.getFullYear() - sixMonthsAgo.getFullYear()) * 12 + (b.startAt.getMonth() - sixMonthsAgo.getMonth());
    if (idx >= 0 && idx < 6 && b.status !== "cancelled") {
      months[idx].count++;
      months[idx].revenue += b.priceCents;
    }
  }

  // Top servicios
  const svcCount = new Map<string, number>();
  for (const b of allRecent) {
    if (b.status !== "cancelled") svcCount.set(b.service.name, (svcCount.get(b.service.name) || 0) + 1);
  }
  const topServices = [...svcCount.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);

  const total = statusCounts.reduce((s, c) => s + c._count, 0);
  const noShow = statusCounts.find((c) => c.status === "no_show")?._count || 0;
  const noShowRate = total ? Math.round((noShow / total) * 100) : 0;
  const monthRevenue = monthStartBookings.reduce((s, b) => s + b.priceCents, 0);
  const waShare = monthStartBookings.length ? Math.round((monthStartBookings.filter((b) => b.source === "whatsapp").length / monthStartBookings.length) * 100) : 0;

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Análisis" title="Métricas" sub={role === "barber" ? "Tu rendimiento" : "Cómo va el negocio"} />

      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Citas (6 meses)" value={months.reduce((s, m) => s + m.count, 0)} icon="calendar" accent="ruby" sparkData={months.map((m) => m.count)} />
        {seesMoney && <StatTile label="Ingresos del mes" value={`€${eur(monthRevenue)}`} icon="money" accent="gold" />}
        <StatTile label="Tasa de no-show" value={`${noShowRate}%`} icon="user" accent={noShowRate > 12 ? "danger" : "success"} deltaLabel="del total" />
        <StatTile label="% por WhatsApp" value={`${waShare}%`} icon="chat" accent="violet" deltaLabel="de las reservas" />
      </div>

      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Citas por mes</h2>
              <p className="ruby-card-sub">Últimos 6 meses</p>
            </div>
          </div>
          <BarChart data={months.map((m) => m.count)} labels={months.map((m) => m.label)} tipSuffix=" citas" />
        </section>

        <section className="ruby-card ruby-col-5 ruby-card-gold">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Recuperado por Ruby</h2>
              <p className="ruby-card-sub">Huecos rescatados de cancelaciones</p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "10px 0" }}>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 56, color: "var(--gold-text)" }}>{seesMoney ? <>€{eur(recovered._sum.priceCents ?? 0)}</> : <>{recovered._count}</>}</span>
            <span style={{ color: "var(--fg-2)", fontSize: 14 }}>{recovered._count} {recovered._count === 1 ? "cita recuperada" : "citas recuperadas"}</span>
          </div>
          <div className="ruby-foot-note">
            <Icon name="sparkle" size={14} />
            <span>Dinero que se habría perdido con una agenda normal: cada cancelación rellenada por Ruby es facturación rescatada.</span>
          </div>
        </section>
      </div>

      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Servicios más pedidos</h2>
              <p className="ruby-card-sub">Por número de citas</p>
            </div>
          </div>
          <HBar items={topServices} formatValue={(it) => <><span className="ruby-num">{it.value}</span> citas</>} />
        </section>

        <section className="ruby-card ruby-col-5">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Estado de las citas</h2>
            </div>
          </div>
          <div className="ruby-hbar">
            {statusCounts.map((s) => {
              const labelMap: Record<string, string> = { confirmed: "Confirmadas", completed: "Completadas", pending: "Pendientes", cancelled: "Canceladas", no_show: "No vino" };
              const max = Math.max(...statusCounts.map((c) => c._count), 1);
              const colorMap: Record<string, string> = { confirmed: "var(--success)", completed: "var(--gold)", pending: "var(--warning)", cancelled: "var(--danger)", no_show: "var(--fg-3)" };
              return (
                <div key={s.status} className="ruby-hbar-row">
                  <div className="ruby-hbar-name">{labelMap[s.status] || s.status}</div>
                  <div className="ruby-hbar-track">
                    <div className="ruby-hbar-fill" style={{ width: `${(s._count / max) * 100}%`, background: colorMap[s.status] }} />
                  </div>
                  <div className="ruby-hbar-value"><span className="ruby-num">{s._count}</span></div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
