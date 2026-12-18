import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Icon } from "@/components/ui";
import { settingSync } from "@/lib/settings";

const INCIDENT_LABEL: Record<string, string> = {
  wa_failed: "WhatsApp que no salió",
  wa_undelivered: "WhatsApp no entregado",
  ai_error: "fallo de la IA",
  ai_budget: "límite de IA agotado",
};
const fmtK = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(n));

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
  // Claves puestas en el panel (Admin → Ajustes) o en el entorno del servidor.
  const botLLM = !!settingSync("ai.key.anthropic") || !!settingSync("ai.key.openai");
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

  // Incidencias de 24 h agrupadas por barbería y tipo
  const since24 = new Date(Date.now() - 24 * 3600_000);
  const incidents = await prisma.auditLog.findMany({
    where: { action: { startsWith: "incident." }, createdAt: { gte: since24 } },
    select: { tenantId: true, action: true, summary: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const tenantNames = new Map(
    (await prisma.tenant.findMany({ select: { id: true, name: true } })).map((t) => [t.id, t.name])
  );
  const groupsMap = new Map<string, { key: string; tenant: string; kind: string; count: number; last: string }>();
  for (const i of incidents) {
    const kind = i.action.replace("incident.", "");
    const key = `${i.tenantId}-${kind}`;
    const g = groupsMap.get(key);
    if (g) g.count++;
    else groupsMap.set(key, { key, tenant: (i.tenantId && tenantNames.get(i.tenantId)) || "Sistema", kind, count: 1, last: i.summary ?? "" });
  }
  const incidentGroups = [...groupsMap.values()].sort((a, b) => b.count - a.count);

  // Uso de la IA (7 días) por barbería; coste solo si hay precios en Ajustes
  const days7 = Array.from({ length: 7 }, (_, k) => new Date(Date.now() - k * 86400_000).toISOString().slice(0, 10));
  const usage = await prisma.botDailyUsage.groupBy({
    by: ["tenantId"],
    where: { day: { in: days7 } },
    _sum: { runs: true, inputTokens: true, outputTokens: true, cacheReadTokens: true },
  });
  const pIn = Number(settingSync("ai.cost.inputPerMTok") || 0);
  const pOut = Number(settingSync("ai.cost.outputPerMTok") || 0);
  const pCache = Number(settingSync("ai.cost.cachePerMTok") || 0);
  const pricing = pIn > 0 || pOut > 0;
  // Plantillas de WhatsApp enviadas (las que cobra Meta): utilidad y marketing (reseñas).
  // Tarifas de Meta para España en 2026 si no se han puesto otras en Ajustes.
  const waUtility = Number(settingSync("wa.cost.utility") || 0.02);
  const waMarketing = Number(settingSync("wa.cost.marketing") || 0.0707);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000);
  const tplSent = await prisma.waMessage.findMany({
    where: { kind: "template", direction: "out", createdAt: { gte: sevenDaysAgo } },
    select: { tenantId: true, meta: true },
  });
  const waByTenant = new Map<string, { utility: number; marketing: number }>();
  for (const m of tplSent) {
    const row = waByTenant.get(m.tenantId) ?? { utility: 0, marketing: 0 };
    if (m.meta.includes('"review"')) row.marketing++;
    else row.utility++;
    waByTenant.set(m.tenantId, row);
  }
  const usageRows = usage
    .map((u) => {
      const input = u._sum.inputTokens ?? 0;
      const output = u._sum.outputTokens ?? 0;
      const cache = u._sum.cacheReadTokens ?? 0;
      return {
        tenantId: u.tenantId,
        name: tenantNames.get(u.tenantId) ?? u.tenantId,
        runs: u._sum.runs ?? 0,
        input, output, cache,
        cost: (input * pIn + output * pOut + cache * pCache) / 1_000_000,
      };
    })
    // Barberías que han enviado plantillas aunque Ruby no haya contestado nada
    .concat(
      [...waByTenant.keys()]
        .filter((id) => !usage.some((u) => u.tenantId === id))
        .map((id) => ({ tenantId: id, name: tenantNames.get(id) ?? id, runs: 0, input: 0, output: 0, cache: 0, cost: 0 })),
    )
    .map((u) => {
      const wa = waByTenant.get(u.tenantId) ?? { utility: 0, marketing: 0 };
      const waCost = wa.utility * waUtility + wa.marketing * waMarketing;
      return { ...u, tpl: wa.utility + wa.marketing, waCost, total: u.cost + waCost };
    })
    .sort((a, b) => b.runs - a.runs);

  const services = [
    { name: "Base de datos", ok: dbOk, detail: dbOk ? `Conectada · ${tenantCount} barberías` : "Sin conexión", icon: "server" },
    { name: "Motor del bot", ok: true, detail: botLLM ? `IA activa · ${settingSync("ai.bot.model") || "modelo por defecto"}` : "Solo reglas (sin clave de IA)", icon: "chat", warn: !botLLM },
    { name: "WhatsApp (Meta)", ok: waConnected, detail: waConnected ? "Número conectado" : "Pendiente de conectar número real", icon: "whatsapp", warn: !waConnected },
    { name: "Recordatorios", ok: cronOk, detail: cronDetail, icon: "bell", warn: !cronOk },
    { name: "Recuperación de huecos", ok: true, detail: "Activa · por afinidad de barbero", icon: "sparkle" },
  ];

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Orquestador" title="Estado del sistema" sub="Salud de la instancia y servicios de Recepzia" />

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

      {/* Incidencias de las últimas 24 h (WhatsApp, IA) por barbería */}
      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Incidencias · últimas 24 h</h2>
            <p className="ruby-card-sub">WhatsApps que no salieron o no se entregaron, fallos y límite de la IA. Con 3 o más te llega un aviso.</p>
          </div>
        </div>
        {incidentGroups.length === 0 ? (
          <p className="sy-empty">Sin incidencias. Todo ha funcionado.</p>
        ) : (
          <div className="sy-rows">
            {incidentGroups.map((g) => (
              <div key={g.key} className="sy-row">
                <span className={`sy-dot ${g.count >= 3 || g.kind === "ai_budget" ? "is-bad" : ""}`} aria-hidden="true" />
                <span className="sy-main">
                  <strong>{g.tenant} · {INCIDENT_LABEL[g.kind] ?? g.kind}</strong>
                  <span>{g.last}</span>
                </span>
                <span className="sy-n ruby-num">{g.count}×</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Uso de la IA de los últimos 7 días por barbería */}
      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Uso y coste por barbería · 7 días</h2>
            <p className="ruby-card-sub">
              Respuestas de los asistentes (IA) y plantillas de WhatsApp enviadas, que son las que cobra Meta.
              {pricing ? " Coste estimado con los precios de Ajustes." : " Pon el precio por millón de tokens en Ajustes para ver el coste de la IA."}
            </p>
          </div>
        </div>
        {usageRows.length === 0 ? (
          <p className="sy-empty">Sin uso de la IA ni plantillas enviadas esta semana.</p>
        ) : (
          <div className="ruby-table-wrap">
            <table className="ruby-table">
              <thead>
                <tr><th>Barbería</th><th className="ruby-num-cell">Respuestas</th><th className="ruby-num-cell">Entrada</th><th className="ruby-num-cell">Caché</th><th className="ruby-num-cell">Salida</th>{pricing && <th className="ruby-num-cell">Coste IA</th>}<th className="ruby-num-cell">Plantillas WA</th><th className="ruby-num-cell">Coste WA</th><th className="ruby-num-cell">Total</th></tr>
              </thead>
              <tbody>
                {usageRows.map((u) => (
                  <tr key={u.tenantId}>
                    <td>{u.name}</td>
                    <td className="ruby-num-cell ruby-num">{u.runs}</td>
                    <td className="ruby-num-cell ruby-num">{fmtK(u.input)}</td>
                    <td className="ruby-num-cell ruby-num">{fmtK(u.cache)}</td>
                    <td className="ruby-num-cell ruby-num">{fmtK(u.output)}</td>
                    {pricing && <td className="ruby-num-cell ruby-num">{u.cost.toFixed(2)} $</td>}
                    <td className="ruby-num-cell ruby-num">{u.tpl}</td>
                    <td className="ruby-num-cell ruby-num">{u.waCost.toFixed(2)} $</td>
                    <td className="ruby-num-cell ruby-num"><b>{u.total.toFixed(2)} $</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Parámetros globales</h2>
            <p className="ruby-card-sub">Aplican a todas las barberías</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Modelo del bot</h4><p>Modelo de Claude que atiende el WhatsApp. Se cambia en Admin → Ajustes.</p></div>
            <span className="ruby-badge ruby-badge-gold">{settingSync("ai.bot.model") || "claude-haiku-4-5-20251001"}</span>
          </div>
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Aislamiento de datos</h4><p>Una base de datos compartida; cada consulta se filtra por barbería (tenantDb) y hay tests que impiden ver datos de otra.</p></div>
            <span className="ruby-badge ruby-badge-success">Por barbería</span>
          </div>
          <div className="ruby-setting-row">
            <div className="ruby-setting-info"><h4>Versión</h4><p>Commit desplegado (scripts/deploy.sh).</p></div>
            <span className="ruby-badge ruby-badge-muted">{process.env.RUBY_COMMIT || "sin dato"}</span>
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
