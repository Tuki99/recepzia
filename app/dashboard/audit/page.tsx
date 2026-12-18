import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Icon, EmptyState } from "@/components/ui";
import { fmtDateShort, fmtTime, WEEKDAYS_ABBR } from "@/lib/constants";
import { botNameOf } from "@/lib/receptionist";

// Actor interno del asistente en el registro: "Ruby" (histórico, se mantiene
// en todos los sectores) y "Ruby (IA)". Se muestra con el nombre del negocio.
const BOT_ACTORS = new Set(["Ruby", "Ruby (IA)", "bot"]);

const ICON_FOR: Record<string, { icon: string; color: string }> = {
  "booking.created": { icon: "plus", color: "var(--success)" },
  "booking.confirmed": { icon: "check", color: "var(--success)" },
  "booking.completed": { icon: "star", color: "var(--gold-text)" },
  "booking.cancelled": { icon: "x", color: "var(--danger)" },
  "booking.no_show": { icon: "user", color: "var(--fg-3)" },
  "gap.recovered": { icon: "sparkle", color: "var(--ruby)" },
  "gap.filled": { icon: "sparkle", color: "var(--ruby)" },
  "client.created": { icon: "user", color: "var(--violet)" },
  "service.created": { icon: "scissors", color: "var(--gold-text)" },
  "service.updated": { icon: "scissors", color: "var(--gold-text)" },
  "settings.updated": { icon: "cog", color: "var(--fg-1)" },
  "reminder.sent": { icon: "bell", color: "var(--violet)" },
};

export default async function AuditPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 });

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Sistema" title="Actividad" sub={`Todo lo que pasa en tu negocio, con o sin ${botName}`} />

      <section className="ruby-card">
        <div style={{ display: "flex", flexDirection: "column" }}>
          {logs.map((l, i) => {
            const meta = ICON_FOR[l.action] || { icon: "dots", color: "var(--fg-2)" };
            const isRuby = BOT_ACTORS.has(l.actor);
            return (
              <div key={l.id} style={{ display: "flex", gap: 14, padding: "12px 0", borderBottom: i < logs.length - 1 ? "1px solid var(--border)" : "none" }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: `color-mix(in oklch, ${meta.color}, transparent 86%)`, color: meta.color, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <Icon name={meta.icon} size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, color: "var(--fg-0)" }}>{l.summary || l.action}</div>
                  <div style={{ fontSize: 11.5, color: "var(--fg-2)", marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
                    {isRuby ? (
                      <span className="ruby-badge ruby-badge-gold ruby-badge-sm"><Icon name="gem" size={9} /> {botName}</span>
                    ) : (
                      <span>{l.actor}</span>
                    )}
                    <span className="ruby-cita-dot">·</span>
                    <span>{WEEKDAYS_ABBR[l.createdAt.getDay()]} {fmtDateShort(l.createdAt)} · {fmtTime(l.createdAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {logs.length === 0 && (
            <EmptyState compact image={null} icon="clock" title="Sin actividad todavía">
              Aquí quedará registrado todo lo que hagan {botName}, el equipo y el asistente.
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  );
}
