import Link from "next/link";
import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Icon } from "@/components/ui";
import { eur } from "@/lib/constants";
import { operationalColor } from "@/lib/brand";
import { VERTICALS } from "@/lib/vertical";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/**
 * Negocio (v5 · panel modular): cifras del mes comparadas con el mes pasado,
 * facturación día a día, quién factura qué y qué servicios tiran del negocio.
 * Debajo, las puertas a las pantallas de gestión.
 */
export default async function NegocioPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  // Mismo tramo del mes pasado (del 1 al mismo día y hora) para comparar en igualdad
  const lastSameSpan = new Date(lastStart.getTime() + (now.getTime() - monthStart.getTime()));
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const v = VERTICALS[tenant.vertical] || VERTICALS.barberia;

  const [done, lastDone, recovered, newClients, lastNewClients, noShows, monthBookings, waBookings, services, barbers] = await Promise.all([
    db.booking.findMany({
      where: { status: "completed", startAt: { gte: monthStart, lt: now } },
      select: { startAt: true, priceCents: true, barberId: true, serviceId: true },
    }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { status: "completed", startAt: { gte: lastStart, lt: lastSameSpan } } }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: monthStart } } }),
    db.client.count({ where: { createdAt: { gte: monthStart } } }),
    db.client.count({ where: { createdAt: { gte: lastStart, lt: lastSameSpan } } }),
    db.booking.count({ where: { status: "no_show", startAt: { gte: monthStart, lt: now } } }),
    db.booking.count({ where: { status: { not: "cancelled" }, startAt: { gte: monthStart, lt: now } } }),
    db.booking.count({ where: { status: { not: "cancelled" }, source: "whatsapp", createdAt: { gte: monthStart } } }),
    db.service.findMany({ select: { id: true, name: true, active: true } }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, color: true } }),
  ]);

  const doneCents = done.reduce((s, b) => s + b.priceCents, 0);
  const lastCents = lastDone._sum.priceCents ?? 0;
  const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null);
  const revDelta = pct(doneCents, lastCents);
  const noShowRate = monthBookings > 0 ? Math.round((noShows / monthBookings) * 100) : 0;

  // Facturación por día del mes (hora local del servidor = la del negocio)
  const perDay = new Array(daysInMonth).fill(0) as number[];
  for (const b of done) perDay[b.startAt.getDate() - 1] += b.priceCents;
  const maxDay = Math.max(1, ...perDay);
  const today = now.getDate();

  // Por profesional y por servicio
  const byBarber = barbers
    .map((b) => {
      const mine = done.filter((k) => k.barberId === b.id);
      return { ...b, n: mine.length, cents: mine.reduce((s, k) => s + k.priceCents, 0) };
    })
    .sort((a, z) => z.cents - a.cents);
  const maxBarber = Math.max(1, ...byBarber.map((b) => b.cents));
  const svcName = new Map(services.map((s) => [s.id, s.name]));
  const bySvc = [...done.reduce((m, k) => m.set(k.serviceId, { n: (m.get(k.serviceId)?.n ?? 0) + 1, cents: (m.get(k.serviceId)?.cents ?? 0) + k.priceCents }), new Map<string, { n: number; cents: number }>())]
    .map(([id, x]) => ({ name: svcName.get(id) ?? "Servicio", ...x }))
    .sort((a, z) => z.cents - a.cents)
    .slice(0, 5);
  const maxSvc = Math.max(1, ...bySvc.map((s) => s.cents));

  const doors: { href: string; icon: string; title: string; text: string }[] = [
    { href: "/dashboard/metrics", icon: "chart", title: "Métricas", text: "Citas por mes, no-shows y cuánto entra por WhatsApp." },
    { href: "/dashboard/revenue", icon: "money", title: "Ingresos", text: `Facturación por mes, por ${v.staffSingular.toLowerCase()} y por servicio.` },
    { href: "/dashboard/services", icon: "scissors", title: "Servicios y precios", text: `${services.filter((s) => s.active).length} servicios activos.` },
    { href: "/dashboard/staff", icon: "team", title: v.staffPlural, text: `${barbers.length} en activo · horarios y accesos.` },
    { href: "/dashboard/audit", icon: "clock", title: "Actividad", text: `Todo lo que ha pasado, hecho por ${botName} o por el equipo.` },
    { href: "/dashboard/settings", icon: "cog", title: "Ajustes", text: `Datos del negocio, cómo trabaja ${botName}, avisos y fidelidad.` },
  ];

  const monthName = MONTHS[now.getMonth()];
  const lastMonthName = MONTHS[lastStart.getMonth()];

  return (
    <div className="ruby-screen ng">
      <PageHead eyebrow="Negocio" title={`Así va ${monthName}`} sub={`Del 1 al ${today} de ${monthName}, comparado con el mismo tramo de ${lastMonthName}.`} />

      <div className="hk-kpis ng-kpis" role="list">
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">Facturado</span>
          <span className="hk-kpi-v ruby-num">{eur(doneCents)} €</span>
          <span className={`hk-kpi-d ${revDelta != null && revDelta > 0 ? "is-up" : revDelta != null && revDelta < 0 ? "is-down" : ""}`}>
            {revDelta == null ? `${done.length} ${done.length === 1 ? "servicio hecho" : "servicios hechos"}` : (Math.abs(revDelta) <= 200 ? `${revDelta > 0 ? "+" : ""}${revDelta} % vs. ${lastMonthName}` : `${eur(lastCents)} € en ${lastMonthName}`) + ` · ${done.length} ${done.length === 1 ? "servicio" : "servicios"}`}
          </span>
        </div>
        <div className="hk-kpi is-gold" role="listitem">
          <span className="hk-kpi-l">Recuperado por {botName}</span>
          <span className="hk-kpi-v ruby-num">{eur(recovered._sum.priceCents ?? 0)} €</span>
          <span className="hk-kpi-d">{recovered._count} {recovered._count === 1 ? "hueco rescatado" : "huecos rescatados"}</span>
        </div>
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">Reservas por WhatsApp</span>
          <span className="hk-kpi-v ruby-num">{waBookings}</span>
          <span className="hk-kpi-d">{monthBookings ? `${Math.min(100, Math.round((waBookings / monthBookings) * 100))} % de las citas del mes` : "este mes"}</span>
        </div>
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">Clientes nuevos</span>
          <span className="hk-kpi-v ruby-num">{newClients}</span>
          <span className="hk-kpi-d">{lastNewClients ? `${lastNewClients} en el mismo tramo de ${lastMonthName}` : "este mes"}</span>
        </div>
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">No vinieron</span>
          <span className="hk-kpi-v ruby-num">{noShows}</span>
          <span className={`hk-kpi-d ${noShowRate >= 10 ? "is-down" : ""}`}>{noShowRate} % de las citas</span>
        </div>
      </div>

      <div className="ng-grid">
        <section className="hk-card ng-days" aria-label="Facturación día a día">
          <div className="hk-card-head">
            <h2 className="hk-h2">Facturación día a día</h2>
            <Link href="/dashboard/revenue" className="hk-link">Ingresos <Icon name="chevronR" size={14} /></Link>
          </div>
          <div className="ng-bars" role="img" aria-label={`Facturación diaria de ${monthName}; el mejor día, ${eur(maxDay)} €`}>
            {perDay.map((c, i) => (
              <span
                key={i}
                className={`ng-bar ${i + 1 === today ? "is-today" : ""} ${i + 1 > today ? "is-future" : ""}`}
                title={`${i + 1} de ${monthName}: ${eur(c)} €`}
              >
                <i style={{ height: `${i + 1 > today ? 0 : Math.max(c ? 4 : 0, (c / maxDay) * 100)}%` }} />
              </span>
            ))}
          </div>
          <div className="ng-axis">
            <span>1</span>
            <span>{Math.ceil(daysInMonth / 2)}</span>
            <span>{daysInMonth}</span>
          </div>
        </section>

        <section className="hk-card ng-rank" aria-label={`Por ${v.staffSingular.toLowerCase()}`}>
          <div className="hk-card-head">
            <h2 className="hk-h2">Por {v.staffSingular.toLowerCase()}</h2>
            <Link href="/dashboard/staff" className="hk-link">{v.staffPlural} <Icon name="chevronR" size={14} /></Link>
          </div>
          {byBarber.length === 0 && <p className="hk-empty">Aún no hay {v.staffPlural.toLowerCase()} en activo.</p>}
          {byBarber.map((b) => (
            <div key={b.id} className="ng-row">
              <span className="ng-row-name"><i style={{ background: operationalColor(b.color) }} />{b.name.split(" ")[0]}</span>
              <span className="ng-row-bar"><i style={{ width: `${(b.cents / maxBarber) * 100}%` }} /></span>
              <span className="ng-row-v ruby-num">{eur(b.cents)} €</span>
              <span className="ng-row-n">{b.n} {b.n === 1 ? "servicio" : "servicios"}</span>
            </div>
          ))}
        </section>

        <section className="hk-card ng-rank" aria-label="Servicios que más facturan">
          <div className="hk-card-head">
            <h2 className="hk-h2">Servicios que más facturan</h2>
            <Link href="/dashboard/services" className="hk-link">Servicios <Icon name="chevronR" size={14} /></Link>
          </div>
          {bySvc.length === 0 && <p className="hk-empty">Aún no hay servicios hechos este mes.</p>}
          {bySvc.map((s) => (
            <div key={s.name} className="ng-row">
              <span className="ng-row-name">{s.name}</span>
              <span className="ng-row-bar"><i style={{ width: `${(s.cents / maxSvc) * 100}%` }} /></span>
              <span className="ng-row-v ruby-num">{eur(s.cents)} €</span>
              <span className="ng-row-n">{s.n} {s.n === 1 ? "vez" : "veces"}</span>
            </div>
          ))}
        </section>
      </div>

      <h2 className="hk-h2 ng-doors-title">Gestión</h2>
      <div className="ruby-negocio-doors">
        {doors.map((d) => (
          <Link key={d.href} href={d.href} className="ruby-card ruby-negocio-door">
            <span className="ruby-negocio-door-icon"><Icon name={d.icon} size={18} /></span>
            <span className="ruby-negocio-door-copy">
              <span className="ruby-negocio-door-title">{d.title}</span>
              <span className="ruby-negocio-door-text">{d.text}</span>
            </span>
            <Icon name="chevronR" size={16} />
          </Link>
        ))}
      </div>
    </div>
  );
}
