import { requireTenantContext } from "@/lib/ctx";
import { tenantPerms, hasRole } from "@/lib/rbac";
import { PageHead, Avatar, Icon, EmptyState } from "@/components/ui";
import NewClientForm from "@/components/clients/NewClientForm";
import { eur, type Role } from "@/lib/constants";
import { clientAgendaScope, clientSearchWhere, isOwnAgendaBarber, presentClientPhone } from "@/lib/client-privacy";
import { loyaltyConfig, stamps, nextVisitIsReward } from "@/lib/loyalty";
import { operationalColor } from "@/lib/brand";
import Link from "next/link";

const PAGE = 40;
const AWAY_DAYS = 45;

type Filter = "all" | "vip" | "away" | "noshow" | "new";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "vip", label: "VIP" },
  { key: "away", label: `Sin venir +${AWAY_DAYS} días` },
  { key: "noshow", label: "Con ausencias" },
  { key: "new", label: "Nuevos este mes" },
];
const FILTER_HINT: Record<Filter, string> = {
  all: "en tu base",
  vip: "marcados como VIP",
  away: "para recuperar",
  noshow: "han faltado alguna vez",
  new: "fichas creadas este mes",
};

/** Clientes (v4): filas compactas, búsqueda, filtros útiles y carga por partes. */
export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; f?: string; sort?: string; n?: string }>;
}) {
  const { db, tenant, session } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const sp = await searchParams;
  const q = sp.q?.trim() || "";
  const ownAgendaOnly = isOwnAgendaBarber(role, perms.seesAllCalendars);
  // Filtros y orden por gasto usan acumulados globales: no para la cartera personal.
  const filter: Filter = !ownAgendaOnly && FILTERS.some((x) => x.key === sp.f) ? (sp.f as Filter) : "all";
  const sort: "name" | "best" = !ownAgendaOnly && sp.sort === "best" ? "best" : "name";
  const limit = Math.min(400, Math.max(PAGE, Math.trunc(Number(sp.n) || PAGE)));
  const ownBarberId = session.barberId || "__sin_vincular__";
  const agendaScope = clientAgendaScope(role, perms.seesAllCalendars, session.barberId);
  const awayFrom = new Date(Date.now() - AWAY_DAYS * 86400_000);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const filterWhere =
    filter === "vip" ? { vip: true }
    : filter === "away" ? { lastVisitAt: { lt: awayFrom } }
    : filter === "noshow" ? { noShows: { gt: 0 } }
    : filter === "new" ? { createdAt: { gte: monthStart } }
    : {};
  // Primero se aplica la relación con las citas: sin ella, una búsqueda por
  // nombre permitiría a un barbero descubrir clientes de sus compañeros.
  const where = { ...agendaScope, ...filterWhere, ...(q ? clientSearchWhere(q, perms.seesPhones) : {}) };
  const [clients, matching, total, filterCounts] = await Promise.all([
    db.client.findMany({
      where,
      include: { preferredBarber: true },
      orderBy: sort === "best" ? [{ vip: "desc" }, { totalSpentCents: "desc" }] : [{ name: "asc" }],
      take: limit,
    }),
    db.client.count({ where }),
    db.client.count({ where: agendaScope }),
    // Cuántos hay en cada filtro (solo para quien ve la base completa)
    ownAgendaOnly
      ? Promise.resolve(null)
      : Promise.all([
          db.client.count({ where: { vip: true } }),
          db.client.count({ where: { lastVisitAt: { lt: awayFrom } } }),
          db.client.count({ where: { noShows: { gt: 0 } } }),
          db.client.count({ where: { createdAt: { gte: monthStart } } }),
        ]).then(([vip, away, noshow, nw]) => ({ vip, away, noshow, new: nw }) as Record<Exclude<Filter, "all">, number>),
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
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: q || undefined, f: filter !== "all" ? filter : undefined, sort: sort !== "name" ? sort : undefined, ...patch };
    for (const [k, val] of Object.entries(merged)) if (val) p.set(k, val);
    const s = p.toString();
    return `/dashboard/clients${s ? `?${s}` : ""}`;
  };
  const daysAgo = (d: Date | null) => (d ? Math.floor((Date.now() - d.getTime()) / 86400_000) : null);
  const lastLabel = (d: Date | null) => {
    const n = daysAgo(d);
    if (n === null) return "sin visitas";
    if (n === 0) return "vino hoy";
    if (n < 31) return `hace ${n} d`;
    return `hace ${Math.round(n / 30)} mes${Math.round(n / 30) === 1 ? "" : "es"}`;
  };
  // Separadores A–Z al ordenar por nombre
  let lastLetter = "";
  const letterOf = (name: string) => (name.trim()[0] || "#").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

  return (
    <div className="ruby-screen cl">
      <PageHead
        eyebrow="Tu base"
        title="Clientes"
        sub={`${total} clientes${ownAgendaOnly ? " de tu agenda" : ""}${q || filter !== "all" ? ` · ${matching} coinciden` : ""}`}
        actions={
          <span style={{ display: "inline-flex", gap: 8 }}>
            {hasRole(session.role as Role, "owner") && (
              <a className="ruby-btn ruby-btn-secondary" href="/api/export/clients" title="Descargar todos los clientes en CSV (Excel)">
                <Icon name="download" size={15} /> CSV
              </a>
            )}
            {perms.canEditClients && <NewClientForm />}
          </span>
        }
      />

      <form className="cl-search" action="/dashboard/clients" method="get" role="search">
        <Icon name="search" size={18} />
        <input name="q" className="cl-search-input" placeholder={perms.seesPhones ? "Buscar por nombre o teléfono" : "Buscar por nombre"} defaultValue={q} aria-label="Buscar cliente" enterKeyHint="search" />
        {filter !== "all" && <input type="hidden" name="f" value={filter} />}
        {sort !== "name" && <input type="hidden" name="sort" value={sort} />}
        {q && <Link href={qs({ q: undefined })} className="cl-search-clear" aria-label="Borrar búsqueda"><Icon name="x" size={16} /></Link>}
      </form>

      {!ownAgendaOnly && (
        <div className="cl-tools">
          <nav className="hk-kpis cl-kpis" aria-label="Filtrar clientes">
            {FILTERS.map((x) => {
              const n = x.key === "all" ? total : filterCounts?.[x.key] ?? 0;
              return (
                <Link
                  key={x.key}
                  href={qs({ f: x.key === "all" ? undefined : x.key })}
                  className={`hk-kpi cl-kpi ${filter === x.key ? "is-on" : ""} ${x.key === "away" ? "is-gold" : ""}`}
                  aria-current={filter === x.key ? "true" : undefined}
                >
                  <span className="hk-kpi-l">{x.label}</span>
                  <span className="hk-kpi-v ruby-num">{n}</span>
                  <span className="hk-kpi-d">{FILTER_HINT[x.key]}</span>
                </Link>
              );
            })}
          </nav>
          <div className="cl-sort" role="group" aria-label="Ordenar">
            <Link href={qs({ sort: undefined })} className={sort === "name" ? "is-on" : ""}>A–Z</Link>
            <Link href={qs({ sort: "best" })} className={sort === "best" ? "is-on" : ""}>Mejores</Link>
          </div>
        </div>
      )}

      {clients.length === 0 ? (
        <div className="ruby-card">
          <EmptyState compact image={null} icon="users" title="Sin resultados">
            {ownAgendaOnly ? "Solo aparecen clientes con los que ya tienes una cita." : q ? "Ningún cliente coincide con la búsqueda." : "Las fichas se crean solas cuando alguien reserva por WhatsApp."}
          </EmptyState>
        </div>
      ) : (
        <div className="cl-list">
          {clients.map((c) => {
            const st = statsFor(c);
            const letter = letterOf(c.name);
            const showLetter = sort === "name" && letter !== lastLetter;
            lastLetter = letter;
            const reward = !ownAgendaOnly && loyalty.enabled && nextVisitIsReward(c.visits, loyalty.target);
            return (
              <div key={c.id} className="cl-item">
                {showLetter && <div className="cl-letter" aria-hidden="true">{letter}</div>}
                <Link href={`/dashboard/clients/${c.id}`} className={`cl-row ${c.blocked ? "is-blocked" : ""}`}>
                  <Avatar name={c.name} size={42} vip={!ownAgendaOnly && c.vip} />
                  <span className="cl-main">
                    <span className="cl-name">
                      {c.name}
                      {!ownAgendaOnly && c.vip && <span className="cl-tag is-vip">VIP</span>}
                      {c.blocked && <span className="cl-tag is-blocked">Bloqueado</span>}
                      {reward && <span className="cl-tag is-gold">Premio</span>}
                    </span>
                    <span className="cl-meta">
                      {presentClientPhone(c.phone, perms.seesPhones)}
                      {!ownAgendaOnly && c.preferredBarber && (
                        <> · <i className="cl-dot" style={{ background: operationalColor(c.preferredBarber.color) }} />{c.preferredBarber.name.split(" ")[0]}</>
                      )}
                    </span>
                  </span>
                  <span className="cl-right">
                    <span className="cl-visits ruby-num">{st.visits} {st.visits === 1 ? "visita" : "visitas"}</span>
                    <span className="cl-sub">
                      {ownAgendaOnly ? (st.noShows ? `${st.noShows} no vino` : "") : lastLabel(c.lastVisitAt)}
                    </span>
                  </span>
                  <span className="cl-wide">
                    {perms.seesRevenue && <span className="cl-col ruby-num"><b>{eur(st.totalSpentCents)} €</b><small>gastado</small></span>}
                    {!ownAgendaOnly && loyalty.enabled && <span className="cl-col ruby-num"><b>{stamps(c.visits, loyalty.target)}/{loyalty.target}</b><small>sellos</small></span>}
                    <span className={`cl-col ruby-num ${st.noShows ? "is-bad" : ""}`}><b>{st.noShows}</b><small>no vino</small></span>
                  </span>
                  <Icon name="chevronR" size={16} className="cl-chev" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {matching > clients.length && (
        <Link href={qs({ n: String(limit + PAGE) })} className="ruby-btn ruby-btn-secondary cl-more" scroll={false}>
          Ver {Math.min(PAGE, matching - clients.length)} más · quedan {matching - clients.length}
        </Link>
      )}
    </div>
  );
}
