import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, StatTile, Icon } from "@/components/ui";
import { eur } from "@/lib/constants";
import { enterTenant, setTenantStatus } from "./actions";

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: "Activa", cls: "ruby-badge-success" },
  trial: { label: "Prueba", cls: "ruby-badge-gold" },
  paused: { label: "Pausada", cls: "ruby-badge-warning" },
  churned: { label: "Baja", cls: "ruby-badge-danger" },
};

export default async function AdminPage() {
  await requireAdmin();
  const since = new Date(Date.now() - 30 * 86400000);

  const [tenants, barberG, bookG, recovG, waG] = await Promise.all([
    prisma.tenant.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }] }),
    prisma.barber.groupBy({ by: ["tenantId"], _count: true, where: { active: true } }),
    prisma.booking.groupBy({ by: ["tenantId"], _count: true, where: { startAt: { gte: since }, status: { not: "cancelled" } } }),
    prisma.booking.groupBy({ by: ["tenantId"], _count: true, where: { fromWaitlist: true, startAt: { gte: since } } }),
    prisma.tenant.findMany({ where: { waConnected: true }, select: { id: true } }),
  ]);
  const cnt = (g: { tenantId: string | null; _count: number }[], id: string) => g.find((x) => x.tenantId === id)?._count || 0;
  const waSet = new Set(waG.map((w) => w.id));

  const active = tenants.filter((t) => t.status === "active").length;
  const mrr = tenants.reduce((s, t) => s + (t.status === "active" ? t.mrrCents : 0), 0);
  const bookings30 = bookG.reduce((s, g) => s + g._count, 0);
  const recovered30 = recovG.reduce((s, g) => s + g._count, 0);

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Orquestador" title="Flota Ruby" sub="Todas las barberías de Recepzia · datos en vivo y aislados" />

      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Barberías activas" value={active} icon="server" accent="ruby" deltaLabel={`de ${tenants.length}`} />
        <StatTile label="MRR" value={`€${eur(mrr)}`} icon="money" accent="gold" deltaLabel="recurrente / mes" />
        <StatTile label="Citas (30 días)" value={bookings30} icon="calendar" accent="violet" />
        <StatTile label="Huecos recuperados" value={recovered30} icon="sparkle" accent="success" deltaLabel="en 30 días" />
      </div>

      <div className="ruby-fleet-grid">
        {tenants.map((t) => {
          const badge = STATUS_BADGE[t.status] || STATUS_BADGE.active;
          return (
            <div key={t.id} className="ruby-tenant">
              <div className="ruby-tenant-head">
                <div className="ruby-tenant-mark" style={{ background: `linear-gradient(135deg, ${t.primaryColor}, color-mix(in oklch, ${t.primaryColor}, black 25%))` }}>{t.name.charAt(0)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="ruby-tenant-name">{t.name}</div>
                  <div className="ruby-tenant-city">{t.city} · {cnt(barberG, t.id)} barberos {waSet.has(t.id) ? "· WA ✓" : ""}</div>
                </div>
                <span className={`ruby-badge ${badge.cls} ruby-badge-sm`}>{badge.label}</span>
              </div>
              <div className="ruby-tenant-stats">
                <div className="ruby-tenant-stat"><div className="ruby-tenant-stat-v">{cnt(bookG, t.id)}</div><div className="ruby-tenant-stat-l">Citas 30d</div></div>
                <div className="ruby-tenant-stat"><div className="ruby-tenant-stat-v is-gold">{cnt(recovG, t.id)}</div><div className="ruby-tenant-stat-l">Recuperadas</div></div>
                <div className="ruby-tenant-stat"><div className="ruby-tenant-stat-v">€{eur(t.mrrCents)}</div><div className="ruby-tenant-stat-l">MRR</div></div>
              </div>
              <form action={enterTenant.bind(null, t.id)} style={{ marginTop: 12 }}>
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                  <Icon name="arrowRight" size={15} /> Entrar al panel
                </button>
              </form>
              <form action={setTenantStatus.bind(null, t.id, t.status === "paused" ? "active" : "paused")} style={{ marginTop: 8 }}>
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center", opacity: 0.85 }}>
                  {t.status === "paused" ? "▶ Reactivar bot" : "⏸ Pausar bot (kill-switch)"}
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
