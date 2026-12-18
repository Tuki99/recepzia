import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Avatar, EmptyState } from "@/components/ui";
import { ToggleServiceButton, NewServiceForm } from "@/components/services/ServiceControls";
import ServiceEditor from "@/components/services/ServiceEditor";
import { eur } from "@/lib/constants";
import { verticalOf } from "@/lib/vertical";
import { operationalColor } from "@/lib/brand";

/**
 * Servicios (v5): cifras del mes arriba y una fila por servicio con precio y
 * duración editables en el sitio, lo que ha rendido este mes y quién lo hace.
 */
export default async function ServicesPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [services, monthRows] = await Promise.all([
    db.service.findMany({
      include: { barbers: { include: { barber: true } } },
      orderBy: [{ active: "desc" }, { sortOrder: "asc" }],
    }),
    db.booking.groupBy({
      by: ["serviceId"],
      where: { status: "completed", startAt: { gte: monthStart, lt: now } },
      _count: { _all: true },
      _sum: { priceCents: true },
    }),
  ]);

  const month = new Map(monthRows.map((r) => [r.serviceId, { n: r._count._all, cents: r._sum.priceCents ?? 0 }]));
  const active = services.filter((s) => s.active);
  const totalN = monthRows.reduce((s, r) => s + r._count._all, 0);
  const totalCents = monthRows.reduce((s, r) => s + (r._sum.priceCents ?? 0), 0);
  const top = [...services].sort((a, z) => (month.get(z.id)?.n ?? 0) - (month.get(a.id)?.n ?? 0))[0];
  const topN = top ? month.get(top.id)?.n ?? 0 : 0;
  const maxCents = Math.max(1, ...monthRows.map((r) => r._sum.priceCents ?? 0));

  return (
    <div className="ruby-screen sv">
      <PageHead
        eyebrow="Gestión"
        title="Servicios"
        sub={`Lo que ofreces y lo que ${botName} puede reservar. Cambia el precio o la duración y pulsa Guardar.`}
        actions={<NewServiceForm />}
      />

      {services.length > 0 && (
        <div className="hk-kpis" role="list">
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Servicios activos</span>
            <span className="hk-kpi-v ruby-num">{active.length}</span>
            <span className="hk-kpi-d">{services.length - active.length ? `${services.length - active.length} desactivados` : "todos activos"}</span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Ticket medio</span>
            <span className="hk-kpi-v ruby-num">{totalN ? `${eur(Math.round(totalCents / totalN))} €` : "—"}</span>
            <span className="hk-kpi-d">{totalN} {totalN === 1 ? "servicio hecho" : "servicios hechos"} este mes</span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">El más pedido</span>
            <span className="hk-kpi-v cf-kpi-text">{topN ? top.name : "—"}</span>
            <span className="hk-kpi-d">{topN ? `${topN} ${topN === 1 ? "vez" : "veces"} este mes` : "aún sin servicios hechos"}</span>
          </div>
        </div>
      )}

      {services.length === 0 ? (
        <div className="ruby-card">
          <EmptyState image={null} icon="scissors" title="Aún no hay servicios">
            Crea el primero {verticalOf(tenant).serviceExamples} para que {botName} pueda ofrecerlo y agendar por WhatsApp.
          </EmptyState>
        </div>
      ) : (
        <section className="hk-card sv-list" aria-label="Servicios">
          <div className="sv-row sv-row-head" aria-hidden="true">
            <span>Servicio</span>
            <span>Precio y duración</span>
            <span>Este mes</span>
            <span>Lo hacen</span>
            <span>Activo</span>
          </div>
          {services.map((s) => {
            const m = month.get(s.id) ?? { n: 0, cents: 0 };
            return (
              <div key={s.id} className={`sv-row ${s.active ? "" : "is-off"}`}>
                <span className="sv-name">
                  <i style={{ background: operationalColor(s.color) }} />
                  <span>
                    <b>{s.name}</b>
                    <small>{s.category}{s.active ? "" : ` · desactivado: ${botName} no lo ofrece`}</small>
                  </span>
                </span>
                <ServiceEditor id={s.id} name={s.name} priceCents={s.priceCents} durationMin={s.durationMin} />
                <span className="sv-month">
                  <b className="ruby-num">{eur(m.cents)} €</b>
                  <small>{m.n} {m.n === 1 ? "vez" : "veces"}</small>
                  <span className="sv-month-bar"><i style={{ width: `${(m.cents / maxCents) * 100}%` }} /></span>
                </span>
                <span className="sv-who">
                  {s.barbers.length === 0 ? (
                    <small className="sv-warn">Nadie lo tiene asignado</small>
                  ) : (
                    s.barbers.slice(0, 5).map((bs, i) => (
                      <span key={bs.barberId} style={{ marginLeft: i ? -8 : 0 }} title={bs.barber.name}>
                        <Avatar name={bs.barber.name} hue={bs.barber.hue} size={28} />
                      </span>
                    ))
                  )}
                </span>
                <span className="sv-toggle"><ToggleServiceButton id={s.id} active={s.active} /></span>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
