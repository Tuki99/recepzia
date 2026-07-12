import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Avatar, Icon } from "@/components/ui";
import NewClientForm from "@/components/clients/NewClientForm";
import { eur } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";
import Link from "next/link";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { db } = await requireTenantContext();
  const { q } = await searchParams;
  // Client.phone se guarda en E.164 (normalizePhone, B4): buscar "600 11 12 22"
  // debe encontrar "+34600111222". Si q no parece teléfono, normalizePhone lo
  // devuelve tal cual (inofensivo para el contains de phone).
  const qPhone = q ? normalizePhone(q) : undefined;
  const where = q
    ? { OR: [{ name: { contains: q } }, { phone: { contains: qPhone } }] }
    : {};
  const clients = await db.client.findMany({
    where,
    include: { preferredBarber: true },
    orderBy: [{ vip: "desc" }, { totalSpentCents: "desc" }],
    take: 60,
  });
  const total = await db.client.count();

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Tu base"
        title="Clientes"
        sub={`${total} clientes${q ? ` · resultados de "${q}"` : ""}`}
        actions={<NewClientForm />}
      />

      {/* Buscador */}
      <form className="ruby-search" action="/dashboard/clients" method="get">
        <Icon name="search" size={16} className="ruby-search-icon" />
        <input name="q" className="ruby-search-input" placeholder="Buscar por nombre o teléfono…" defaultValue={q || ""} />
      </form>

      {/* Tabla desktop */}
      <div className="ruby-card ruby-table-wrap ruby-desktop-only">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Cliente</th>
              <th>Barbero habitual</th>
              <th className="ruby-num-cell">Visitas</th>
              <th className="ruby-num-cell">Gastado</th>
              <th className="ruby-num-cell">No-shows</th>
              <th className="ruby-num-cell">Fidelidad</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id} className={c.blocked ? "is-blocked" : ""}>
                <td>
                  <div className="ruby-table-cli">
                    <Avatar name={c.name} size={36} vip={c.vip} />
                    <div>
                      <div className="ruby-table-cli-name">
                        {c.name}
                        {c.vip && <span className="ruby-vip-tag">VIP</span>}
                        {c.blocked && <span className="ruby-badge ruby-badge-danger ruby-badge-sm">Bloqueado</span>}
                      </div>
                      <div className="ruby-table-cli-phone">{c.phone}</div>
                    </div>
                  </div>
                </td>
                <td>
                  {c.preferredBarber ? (
                    <span className="ruby-table-staff" style={{ color: c.preferredBarber.color }}>
                      <span className="ruby-table-staff-dot" style={{ background: c.preferredBarber.color }} />
                      {c.preferredBarber.name.split(" ")[0]}
                    </span>
                  ) : (
                    <span className="ruby-contact-mute">—</span>
                  )}
                </td>
                <td className="ruby-num-cell"><span className="ruby-num">{c.visits}</span></td>
                <td className="ruby-num-cell"><span className="ruby-num" style={{ color: "var(--gold)" }}>€{eur(c.totalSpentCents)}</span></td>
                <td className="ruby-num-cell">{c.noShows > 0 ? <span className="ruby-noshow ruby-num">{c.noShows}</span> : <span className="ruby-contact-mute">0</span>}</td>
                <td className="ruby-num-cell">
                  <span className="ruby-loyalty"><Icon name="star" size={13} /><span className="ruby-num">{c.points}</span></span>
                </td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--fg-2)" }}>Sin resultados.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cards móvil */}
      <div className="ruby-clients-cards ruby-mobile-only">
        {clients.map((c) => (
          <div key={c.id} className={`ruby-ccard ${c.blocked ? "is-blocked" : ""}`}>
            <div className="ruby-ccard-head">
              <Avatar name={c.name} size={44} vip={c.vip} />
              <div className="ruby-ccard-info">
                <div className="ruby-ccard-name">{c.name}</div>
                <div className="ruby-ccard-phone">{c.phone}</div>
              </div>
            </div>
            <div className="ruby-ccard-stats">
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v">{c.visits}</div><div className="ruby-ccard-stat-l">Visitas</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v is-gold">€{eur(c.totalSpentCents)}</div><div className="ruby-ccard-stat-l">Gastado</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v">{c.noShows}</div><div className="ruby-ccard-stat-l">No-show</div></div>
              <div className="ruby-ccard-stat"><div className="ruby-ccard-stat-v is-gold">{c.points}</div><div className="ruby-ccard-stat-l">Puntos</div></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
