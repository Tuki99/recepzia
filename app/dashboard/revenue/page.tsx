import { requireRoleInTenant } from "@/lib/ctx";
import { verticalOf } from "@/lib/vertical";
import { PageHead, StatTile, HBar, Avatar, EmptyState } from "@/components/ui";
import BarChart from "@/components/metrics/BarChart";
import { eur, MONTHS_ABBR } from "@/lib/constants";
import { operationalColor } from "@/lib/brand";

export default async function RevenuePage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const v = verticalOf(tenant);
  const now = new Date();
  const sixAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [paid, barbers] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: sixAgo }, status: { in: ["confirmed", "completed"] } },
      include: { service: true, barber: true },
    }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const months: { label: string; revenue: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: MONTHS_ABBR[d.getMonth()], revenue: 0 });
  }
  for (const b of paid) {
    const idx = (b.startAt.getFullYear() - sixAgo.getFullYear()) * 12 + (b.startAt.getMonth() - sixAgo.getMonth());
    if (idx >= 0 && idx < 6) months[idx].revenue += b.priceCents;
  }

  const thisMonth = paid.filter((b) => b.startAt >= monthStart);
  const monthRevenue = thisMonth.reduce((s, b) => s + b.priceCents, 0);
  const avgTicket = thisMonth.length ? Math.round(monthRevenue / thisMonth.length) : 0;
  const total6 = paid.reduce((s, b) => s + b.priceCents, 0);

  // Por barbero (este mes)
  const byBarber = barbers
    .map((bar) => {
      const rev = thisMonth.filter((b) => b.barberId === bar.id).reduce((s, b) => s + b.priceCents, 0);
      return { name: bar.name.split(" ")[0], value: rev, commission: bar.commission, color: operationalColor(bar.color), hue: bar.hue };
    })
    .sort((a, b) => b.value - a.value);

  // Por servicio (este mes)
  const svcMap = new Map<string, number>();
  for (const b of thisMonth) svcMap.set(b.service.name, (svcMap.get(b.service.name) || 0) + b.priceCents);
  const byService = [...svcMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Análisis" title="Ingresos" sub="Facturación del negocio" />

      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Este mes" value={`€${eur(monthRevenue)}`} icon="money" accent="gold" />
        <StatTile label="Ticket medio" value={`€${eur(avgTicket)}`} icon="chart" accent="ruby" />
        <StatTile label="Citas cobradas" value={thisMonth.length} icon="check" accent="success" />
        <StatTile label="Total 6 meses" value={`€${eur(total6)}`} icon="trophy" accent="violet" />
      </div>

      <section className="ruby-card ruby-stagger">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Facturación por mes</h2>
            <p className="ruby-card-sub">Últimos 6 meses</p>
          </div>
          <div className="ruby-card-head-num">
            <span className="ruby-num">€{eur(total6)}</span>
            <span className="ruby-card-head-num-l">acumulado</span>
          </div>
        </div>
        <BarChart data={months.map((m) => Math.round(m.revenue / 100))} labels={months.map((m) => m.label)} accent="var(--gold)" tipPrefix="€" />
      </section>

      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Ingresos por {v.staffSingular.toLowerCase()}</h2>
              <p className="ruby-card-sub">Este mes · con comisión</p>
            </div>
          </div>
          {byBarber.length === 0 && (
            <EmptyState compact image={null} icon="money" title="Sin ingresos este mes todavía">
              En cuanto se completen citas, verás aquí el reparto por {v.staffSingular.toLowerCase()}.
            </EmptyState>
          )}
          <div className="ruby-leaders">
            {byBarber.map((b, i) => (
              <div key={b.name} className="ruby-leader">
                <div className="ruby-leader-rank">{i + 1}</div>
                <Avatar name={b.name} hue={b.hue} size={34} />
                <div className="ruby-leader-info">
                  <div className="ruby-leader-name">{b.name}</div>
                  <div className="ruby-leader-meta">{b.commission > 0 ? `${b.commission}% comisión → €${eur(Math.round((b.value * b.commission) / 100))}` : "Empleado"}</div>
                </div>
                <div className="ruby-leader-amt">€{eur(b.value)}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="ruby-card ruby-col-5">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Por servicio</h2>
              <p className="ruby-card-sub">Este mes</p>
            </div>
          </div>
          <HBar items={byService} accent="var(--gold)" formatValue={(it) => <>€<span className="ruby-num">{eur(it.value)}</span></>} />
        </section>
      </div>
    </div>
  );
}
