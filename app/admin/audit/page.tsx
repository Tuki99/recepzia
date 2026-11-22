// Auditoría GLOBAL (solo admin): todos los eventos de todos los tenants,
// incluidos los de sistema (login.failed, cron.run, backup.done, settings).
import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

const HL: Record<string, "danger" | "gold" | "success" | "warning"> = {
  "login.failed": "danger",
  "tenant.deleted": "danger",
  "system.setting_changed": "gold",
  "user.password_reset": "warning",
  "user.password_recovered": "warning",
  "backup.done": "success",
};

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ tenant?: string; q?: string }> }) {
  await requireAdmin();
  const { tenant = "", q = "" } = await searchParams;

  const [rows, tenants] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        ...(tenant ? { tenantId: tenant } : {}),
        ...(q ? { action: { contains: q } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { tenant: { select: { name: true } } },
    }),
    prisma.tenant.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const fmt = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Recepzia" title="Auditoría global" sub={`Últimos ${rows.length} eventos de toda la plataforma`} />

      <form method="GET" className="ruby-card" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <select className="ruby-input" name="tenant" defaultValue={tenant} style={{ maxWidth: 220 }} aria-label="Filtrar por barbería">
          <option value="">Todas las barberías</option>
          {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input className="ruby-input" name="q" defaultValue={q} placeholder="Filtrar por acción (login, backup, cron…)" style={{ maxWidth: 280 }} aria-label="Filtrar por acción" />
        <button className="ruby-btn ruby-btn-secondary" type="submit">Filtrar</button>
      </form>

      <div className="ruby-card ruby-table-wrap">
        <table className="ruby-table">
          <thead>
            <tr><th>Cuándo</th><th>Barbería</th><th>Acción</th><th>Quién</th><th>Detalle</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fmt.format(r.createdAt)}</td>
                <td style={{ fontSize: 12.5 }}>{r.tenant?.name ?? <span style={{ color: "var(--fg-2)" }}>— sistema</span>}</td>
                <td><Badge color={HL[r.action] ?? "muted"} size="sm">{r.action}</Badge></td>
                <td style={{ fontSize: 12.5, color: "var(--fg-1)" }}>{r.actor}</td>
                <td style={{ fontSize: 12.5, color: "var(--fg-1)", maxWidth: 420, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.summary ?? ""}>{r.summary}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--fg-2)" }}>Sin eventos con esos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
