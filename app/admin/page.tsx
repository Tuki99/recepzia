import { requireAdmin } from "@/lib/ctx";
import { trialDaysLeft } from "@/lib/trial";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { PageHead, StatTile, Icon } from "@/components/ui";
import { eur } from "@/lib/constants";
import { enterTenant, setTenantStatus } from "./actions";
import { operationalColor } from "@/lib/brand";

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
    prisma.booking.groupBy({ by: ["tenantId"], _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: since } } }),
    prisma.tenant.findMany({ where: { waConnected: true }, select: { id: true } }),
  ]);
  const cnt = (g: { tenantId: string | null; _count: number }[], id: string) => g.find((x) => x.tenantId === id)?._count || 0;
  const waSet = new Set(waG.map((w) => w.id));

  // Solo las cuentas "active" pagan: en prueba, pausadas y bajas no suman MRR.
  const active = tenants.filter((t) => t.status === "active").length;
  const inTrial = tenants.filter((t) => t.status === "trial").length;
  const live = tenants.filter((t) => t.status !== "churned");
  const churned = tenants.filter((t) => t.status === "churned");
  const mrr = tenants.reduce((s, t) => s + (t.status === "active" ? t.mrrCents : 0), 0);
  const MRR_LABEL: Record<string, string> = { trial: "En prueba", paused: "Pausada", churned: "De baja" };
  const trialLabel = (d: Date) => { const left = trialDaysLeft(d); return left < 0 ? "Prueba vencida" : left === 0 ? "Prueba: acaba hoy" : `Prueba: ${left} d`; };
  const bookings30 = bookG.reduce((s, g) => s + g._count, 0);
  const recovered30 = recovG.reduce((s, g) => s + g._count, 0);
  const recoveredEur30 = recovG.reduce((s, g) => s + (g._sum.priceCents ?? 0), 0);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Administración"
        title="Operación de cuentas"
        sub="Negocios, usuarios, actividad y estado del servicio."
        actions={
          <Link href="/admin/new" className="ruby-btn ruby-btn-primary">
            <Icon name="plus" size={16} /> Nuevo negocio
          </Link>
        }
      />

      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Cuentas de pago" value={active} icon="server" accent="ruby" deltaLabel={`${inTrial} en prueba${churned.length ? ` · ${churned.length} de baja` : ""}`} />
        <StatTile label="MRR" value={`€${eur(mrr)}`} icon="money" accent="gold" deltaLabel="recurrente / mes" />
        <StatTile label="Citas (30 días)" value={bookings30} icon="calendar" accent="violet" />
        <StatTile label="Recuperado por los asistentes" value={`€${Math.round(recoveredEur30 / 100)}`} icon="sparkle" accent="success" deltaLabel={`${recovered30} huecos en 30 días`} />
      </div>

      <div className="ruby-fleet-grid">{live.map(renderTenant)}</div>

      {churned.length > 0 && (
        <details style={{ marginTop: 24 }}>
          <summary style={{ cursor: "pointer", color: "var(--fg-2)", fontSize: 14 }}>Cuentas de baja ({churned.length})</summary>
          <div className="ruby-fleet-grid" style={{ marginTop: 12, opacity: 0.75 }}>{churned.map(renderTenant)}</div>
        </details>
      )}
    </div>
  );

  function renderTenant(t: (typeof tenants)[number]) {
          const badge = STATUS_BADGE[t.status] || STATUS_BADGE.active;
          const paying = t.status === "active";
          return (
            <div key={t.id} className="ruby-tenant">
              <div className="ruby-tenant-head">
                <div className="ruby-tenant-mark" style={{ background: `linear-gradient(135deg, ${operationalColor(t.primaryColor)}, color-mix(in oklch, ${operationalColor(t.primaryColor)}, black 25%))` }}>{t.name.charAt(0)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link href={`/admin/tenants/${t.id}`} className="ruby-tenant-name" style={{ display: "block" }} title="Abrir ficha (plan, precio, plantillas, baja)">{t.name} <span style={{ fontSize: 11, color: "var(--fg-2)" }}>· editar</span></Link>
                  <div className="ruby-tenant-city">{t.city} · {cnt(barberG, t.id)} profesionales {waSet.has(t.id) ? "· WA ✓" : ""}</div>
                </div>
                <span className={`ruby-badge ${badge.cls} ruby-badge-sm`}>{badge.label}</span>
              </div>
              <div className="ruby-tenant-stats">
                <div className="ruby-tenant-stat"><div className="ruby-tenant-stat-v">{cnt(bookG, t.id)}</div><div className="ruby-tenant-stat-l">Citas 30d</div></div>
                <div className="ruby-tenant-stat"><div className="ruby-tenant-stat-v is-gold">{cnt(recovG, t.id)}</div><div className="ruby-tenant-stat-l">Recuperadas</div></div>
                <div className="ruby-tenant-stat" title={paying ? undefined : `Pagará €${eur(t.mrrCents)}/mes al pasar a activa`}>
                  <div className="ruby-tenant-stat-v">{paying ? `€${eur(t.mrrCents)}` : "—"}</div>
                  <div className="ruby-tenant-stat-l">{paying ? "MRR" : t.status === "trial" && t.trialEndsAt ? trialLabel(t.trialEndsAt) : MRR_LABEL[t.status] ?? "Sin cobro"}</div>
                </div>
              </div>
              <form action={enterTenant.bind(null, t.id)} style={{ marginTop: 12 }}>
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                  <Icon name="arrowRight" size={15} /> Abrir cuenta
                </button>
              </form>
              <form action={setTenantStatus.bind(null, t.id, t.status === "paused" ? "active" : "paused")} style={{ marginTop: 8 }}>
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center", opacity: 0.85 }}>
                  <Icon name={t.status === "paused" ? "play" : "pause"} size={14} />
                  {t.status === "paused" ? "Reactivar automatización" : "Pausar automatización"}
                </button>
              </form>
            </div>
          );
  }
}
