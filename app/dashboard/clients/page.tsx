import { requireTenantContext } from "@/lib/ctx";
import { tenantPerms, hasRole } from "@/lib/rbac";
import { verticalOf } from "@/lib/vertical";
import { PageHead, Avatar, Icon, EmptyState } from "@/components/ui";
import NewClientForm from "@/components/clients/NewClientForm";
import { eur, type Role } from "@/lib/constants";
import { clientAgendaScope, clientSearchWhere, isOwnAgendaBarber, presentClientPhone } from "@/lib/client-privacy";
import { loyaltyConfig, stamps, nextVisitIsReward } from "@/lib/loyalty";
import { operationalColor } from "@/lib/brand";
import Link from "next/link";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { db, tenant, session } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const v = verticalOf(tenant);
  const { q } = await searchParams;
  const ownAgendaOnly = isOwnAgendaBarber(role, perms.seesAllCalendars);
  const ownBarberId = session.barberId || "__sin_vincular__";
  const agendaScope = clientAgendaScope(role, perms.seesAllCalendars, session.barberId);
  // Primero se aplica la relación con las citas: sin ella, una búsqueda por
  // nombre permitiría a un barbero descubrir clientes de sus compañeros.
  const where = { ...agendaScope, ...(q ? clientSearchWhere(q, perms.seesPhones) : {}) };
  const [clients, total] = await Promise.all([
    db.client.findMany({
      where,
      include: { preferredBarber: true },
      // Ordenar por VIP/gasto también revelaría prioridades globales; la
      // cartera personal se ordena de forma neutra por nombre.
      orderBy: ownAgendaOnly ? [{ name: "asc" }] : [{ vip: "desc" }, { totalSpentCents: "desc" }],
      take: 60,
    }),
    db.client.count({ where: agendaScope }),
  ]);

  // Los acumulados de Client son globales. Para la cartera personal se
  // recalculan exclusivamente a partir de las citas del barbero actual.
  const ownRows = ownAgendaOnly && clients.length
    ? await db.booking.groupBy({
        by: ["clientId", "status"],
        where: { barberId: ownBarberId, clientId: { in: clients.map((c) => c.id) } },
        _count: { _all: true },
        _sum: { priceCents: true },
      })
    : [];
  const ownStats = new Map<string, { visits: number; totalSpentCents: number; noShows: number }>();
  for (const row of ownRows) {
    const stats = ownStats.get(row.clientId) ?? { visits: 0, totalSpentCents: 0, noShows: 0 };
    if (row.status === "completed") {
      stats.visits += row._count._all;
      stats.totalSpentCents += row._sum.priceCents ?? 0;
    }
    if (row.status === "no_show") stats.noShows += row._count._all;
    ownStats.set(row.clientId, stats);
  }
  const statsFor = (client: (typeof clients)[number]) =>
    ownAgendaOnly
      ? ownStats.get(client.id) ?? { visits: 0, totalSpentCents: 0, noShows: 0 }
      : { visits: client.visits, totalSpentCents: client.totalSpentCents, noShows: client.noShows };

  const loyalty = loyaltyConfig(tenant);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Tu base"
        title="Clientes"
        sub={`${total} clientes${ownAgendaOnly ? " de tu agenda" : ""}${q ? ` · resultados de "${q}"` : ""}`}
        actions={
          <span style={{ display: "inline-flex", gap: 8 }}>
            {hasRole(session.role as Role, "owner") && (
              <a className="ruby-btn ruby-btn-ghost" href="/api/export/clients" title="Descargar todos los clientes en CSV (Excel)">
                <Icon name="download" size={15} /> CSV
              </a>
            )}
            {perms.canEditClients && <NewClientForm />}
          </span>
        }
      />

      {/* Buscador */}
      <form className="ruby-search" action="/dashboard/clients" method="get">
        <Icon name="search" size={16} className="ruby-search-icon" />
        <input
          name="q"
          className="ruby-search-input"
          placeholder={perms.seesPhones ? "Buscar por nombre o teléfono…" : "Buscar por nombre…"}
          defaultValue={q || ""}
        />
      </form>

      {/* Tabla desktop */}
      <div className="ruby-card ruby-table-wrap ruby-desktop-only">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>{v.staffSingular} habitual</th>
              <th className="ruby-num-cell">Visitas</th>
              <th className="ruby-num-cell">Gastado</th>
              <th className="ruby-num-cell">No vino</th>
              <th className="ruby-num-cell">Fidelidad</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id} className={c.blocked ? "is-blocked" : ""}>
                <td>
                  <Link href={`/dashboard/clients/${c.id}`} className="ruby-table-cli" style={{ textDecoration: "none", color: "inherit" }}>
                    <Avatar name={c.name} size={36} vip={!ownAgendaOnly && c.vip} />
                    <div>
                      <div className="ruby-table-cli-name">
                        {c.name}
                        {!ownAgendaOnly && c.vip && <span className="ruby-vip-tag">VIP</span>}
                        {c.blocked && <span className="ruby-badge ruby-badge-danger ruby-badge-sm">Bloqueado</span>}
                      </div>
                      <div className="ruby-table-cli-phone">{presentClientPhone(c.phone, perms.seesPhones)}</div>
                    </div>
                  </Link>
                </td>
                <td>
                  {!ownAgendaOnly && c.preferredBarber ? (
                    <span className="ruby-table-staff" style={{ color: operationalColor(c.preferredBarber.color) }}>
                      <span className="ruby-table-staff-dot" style={{ background: operationalColor(c.preferredBarber.color) }} />
                      {c.preferredBarber.name.split(" ")[0]}
                    </span>
                  ) : (
                    <span className="ruby-contact-mute">—</span>
                  )}
                </td>
                <td className="ruby-num-cell"><span className="ruby-num">{statsFor(c).visits}</span></td>
                <td className="ruby-num-cell">{perms.seesRevenue ? <span className="ruby-num" style={{ color: "var(--gold-text)" }}>€{eur(statsFor(c).totalSpentCents)}</span> : <span className="ruby-num">{statsFor(c).visits} visitas</span>}</td>
                <td className="ruby-num-cell">{statsFor(c).noShows > 0 ? <span className="ruby-noshow ruby-num">{statsFor(c).noShows}</span> : <span className="ruby-contact-mute">0</span>}</td>
                <td className="ruby-num-cell">
                  {ownAgendaOnly ? (
                    <span className="ruby-contact-mute">—</span>
                  ) : (
                    <span className="ruby-loyalty" style={loyalty.enabled && nextVisitIsReward(c.visits, loyalty.target) ? { color: "var(--gold-text)" } : undefined}><Icon name="star" size={13} /><span className="ruby-num">{loyalty.enabled ? `${stamps(c.visits, loyalty.target)}/${loyalty.target}` : c.points}</span></span>
                  )}
                </td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr><td colSpan={6}>
                <EmptyState image={null} icon="users" title="Sin resultados">
                  {ownAgendaOnly ? "Solo aparecen clientes con los que ya tienes una cita." : "Ningún cliente coincide con la búsqueda. Las fichas se crean solas cuando alguien reserva por WhatsApp."}
                </EmptyState>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cards móvil */}
      <div className="ruby-clients-cards ruby-mobile-only">
        {clients.length === 0 && (
          <div className="ruby-card">
            <EmptyState compact image={null} icon="users" title="Sin resultados">
              Ningún cliente coincide con la búsqueda.
            </EmptyState>
          </div>
        )}
        {clients.map((c) => (
          <Link key={c.id} href={`/dashboard/clients/${c.id}`} className={`ruby-ccard ${c.blocked ? "is-blocked" : ""}`} style={{ textDecoration: "none", color: "inherit" }}>
            <div className="ruby-ccard-head">
              <Avatar name={c.name} size={44} vip={!ownAgendaOnly && c.vip} />
              <div className="ruby-ccard-info">
                <div className="ruby-ccard-name">{c.name}{c.blocked && <span className="ruby-badge ruby-badge-danger ruby-badge-sm" style={{ marginLeft: 6 }}>Bloqueado</span>}</div>
                <div className="ruby-ccard-phone">{presentClientPhone(c.phone, perms.seesPhones)}{!ownAgendaOnly && c.preferredBarber && <span style={{ color: operationalColor(c.preferredBarber.color) }}> · {c.preferredBarber.name.split(" ")[0]}</span>}</div>
              </div>
            </div>
            <div className="ruby-ccard-stats">
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v">{statsFor(c).visits}</div><div className="ruby-ccard-stat-l">Visitas</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v is-gold">{perms.seesRevenue ? `€${eur(statsFor(c).totalSpentCents)}` : `${statsFor(c).visits}v`}</div><div className="ruby-ccard-stat-l">{perms.seesRevenue ? "Gastado" : "Visitas"}</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v">{statsFor(c).noShows}</div><div className="ruby-ccard-stat-l">No-show</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v is-gold">{ownAgendaOnly ? "—" : loyalty.enabled ? `${stamps(c.visits, loyalty.target)}/${loyalty.target}` : c.points}</div><div className="ruby-ccard-stat-l">{ownAgendaOnly ? "Fidelidad" : loyalty.enabled ? "Sellos" : "Puntos"}</div></div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
