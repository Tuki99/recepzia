import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Icon } from "@/components/ui";

export default async function SystemPage() {
  await requireAdmin();

  // Comprobaciones reales del entorno
  let dbOk = true;
  let tenantCount = 0;
  try {
    tenantCount = await prisma.tenant.count();
  } catch {
    dbOk = false;
  }
  const botLLM = !!process.env.OPENAI_API_KEY || !!process.env.ANTHROPIC_API_KEY;
  const waConnected = (await prisma.tenant.count({ where: { waConnected: true } })) > 0;

  // Estado real del cron: se basa en el último AuditLog('cron.run') que deja
  // runCronOnce (lib/cron.ts), no en un texto fijo — así el panel avisa de
  // verdad si el cron del sistema se cae o nunca se instaló.
  const lastCronRun = await prisma.auditLog.findFirst({ where: { action: "cron.run" }, orderBy: { createdAt: "desc" } });
  const cronAgeMin = lastCronRun ? Math.round((Date.now() - lastCronRun.createdAt.getTime()) / 60000) : null;
  const cronOk = cronAgeMin !== null && cronAgeMin < 15; // 3x el intervalo nominal de 5 min
  // Sin sufijo de horas fijo: reminderHours es configurable por tenant
  // (lib/tenant.ts), así que "24h y 2h antes" sería falso en cuanto una
  // barbería tuviera un valor distinto — este panel agrega toda la flota.
  const cronDetail =
    cronAgeMin === null ? "El cron nunca se ha ejecutado — revisar crontab" : cronAgeMin < 1 ? "Última ejecución: hace menos de 1 min" : `Última ejecución: hace ${cronAgeMin} min`;

  const services = [
    { name: "Base de datos", ok: dbOk, detail: dbOk ? `Conectada · ${tenantCount} barberías` : "Sin conexión", icon: "server" },
    { name: "Motor del bot", ok: true, detail: botLLM ? "Híbrido · Claude (Haiku) activo" : "Reglas (sin clave Claude) — degradación elegante", icon: "chat", warn: !botLLM },
    { name: "WhatsApp (Meta)", ok: waConnected, detail: waConnected ? "Número conectado" : "Pendiente de conectar número real", icon: "whatsapp", warn: !waConnected },
    { name: "Recordatorios", ok: cronOk, detail: cronDetail, icon: "bell", warn: !cronOk },
    { name: "Recuperación de huecos", ok: true, detail: "Activa · por afinidad de barbero", icon: "sparkle" },
  ];

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Orquestador" title="Estado del sistema" sub="Salud de la instancia y servicios de Ruby" />

      <div className="ruby-grid ruby-grid-2 ruby-stagger">
        {services.map((s) => (
          <div key={s.name} className="ruby-card" style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 46, height: 46, borderRadius: 12, background: s.ok && !s.warn ? "var(--success-soft)" : s.warn ? "var(--warning-soft)" : "var(--danger-soft)", color: s.ok && !s.warn ? "var(--success)" : s.warn ? "var(--warning)" : "var(--danger)", display: "grid", placeItems: "center", flexShrink: 0 }}>
              <Icon name={s.icon} size={22} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--fg-0)" }}>{s.name}</div>
              <div style={{ fontSize: 12, color: "var(--fg-2)", marginTop: 2 }}>{s.detail}</div>
            </div>
            <span className={`ruby-badge ${s.ok && !s.warn ? "ruby-badge-success" : s.warn ? "ruby-badge-warning" : "ruby-badge-danger"} ruby-badge-sm`}>
              {s.ok && !s.warn ? "OK" : s.warn ? "Aviso" : "Caído"}
            </span>
          </div>
        ))}
      </div>

      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Parámetros globales</h2>
            <p className="ruby-card-sub">Aplican a todas las instancias de la flota</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Modelo del bot</h4><p>Modelo de Claude usado por el motor conversacional.</p></div>
            <span className="ruby-badge ruby-badge-gold">{process.env.RUBY_BOT_MODEL || "claude-haiku-4-5"}</span>
          </div>
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Aislamiento de datos</h4><p>Cada barbería en su propia base de datos (RGPD).</p></div>
            <span className="ruby-badge ruby-badge-success">Por instancia</span>
          </div>
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Versión</h4><p>Ruby · build de demo.</p></div>
            <span className="ruby-badge ruby-badge-muted">v0.1.0</span>
          </div>
        </div>
        <div className="ruby-quick-tip" style={{ marginTop: 16 }}>
          <Icon name="shield" size={14} />
          <span>En producción, el motor del bot usa una <strong>API key de la Anthropic Console</strong> (pago por uso), no una cuenta de suscripción.</span>
        </div>
      </section>
    </div>
  );
}
