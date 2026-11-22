import Link from "next/link";
import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, StatTile, Icon } from "@/components/ui";
import { eur } from "@/lib/constants";
import { VERTICALS } from "@/lib/vertical";

/** «Negocio»: resumen del mes y puerta a las pantallas de gestión que antes
 * ocupaban seis entradas del menú. */
export default async function NegocioPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const v = VERTICALS[tenant.vertical] || VERTICALS.barberia;

  const [done, recovered, newClients, services, barbers, noShows] = await Promise.all([
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { status: "completed", startAt: { gte: monthStart, lt: now } } }),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: monthStart } } }),
    db.client.count({ where: { createdAt: { gte: monthStart } } }),
    db.service.count({ where: { active: true } }),
    db.barber.count({ where: { active: true } }),
    db.booking.count({ where: { status: "no_show", startAt: { gte: monthStart, lt: now } } }),
  ]);
  const monthName = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][now.getMonth()];

  const doors: { href: string; icon: string; title: string; text: string }[] = [
    { href: "/dashboard/metrics", icon: "chart", title: "Métricas", text: "Citas por mes, no-shows y cuánto entra por WhatsApp." },
    { href: "/dashboard/revenue", icon: "money", title: "Ingresos", text: `Facturación por mes, por ${v.staffSingular.toLowerCase()} y por servicio.` },
    { href: "/dashboard/services", icon: "scissors", title: "Servicios y precios", text: `${services} servicios activos.` },
    { href: "/dashboard/staff", icon: "team", title: v.staffPlural, text: `${barbers} en activo · horarios y accesos.` },
    { href: "/dashboard/audit", icon: "clock", title: "Actividad", text: "Todo lo que ha pasado, hecho por Ruby o por el equipo." },
    { href: "/dashboard/settings", icon: "cog", title: "Ajustes", text: "Datos del negocio, cómo trabaja Ruby, avisos y fidelidad." },
  ];

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Negocio" title={`Así va ${monthName}`} sub="Resultados del mes y gestión del negocio" />
      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Facturado este mes" value={`€${eur(done._sum.priceCents ?? 0)}`} icon="money" accent="gold" deltaLabel={`${done._count} servicios completados`} />
        <StatTile label="Recuperado por Ruby" value={`€${eur(recovered._sum.priceCents ?? 0)}`} icon="gem" accent="success" deltaLabel={`${recovered._count} huecos rescatados`} />
        <StatTile label="Clientes nuevos" value={newClients} icon="heart" accent="violet" deltaLabel="este mes" />
        <StatTile label="No vinieron" value={noShows} icon="x" accent="warning" deltaLabel="este mes" />
      </div>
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
