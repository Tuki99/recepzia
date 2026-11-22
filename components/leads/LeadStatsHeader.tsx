"use client";

// Ruby — cabecera de métricas del CRM: tiles + embudo del pipeline + distribución.
import * as React from "react";
import { StatTile, HBar } from "@/components/ui";
import { LEAD_STATUS_FLOW, LEAD_STATUS_META, VERTICAL_LABEL } from "@/lib/constants";
import type { LeadRow } from "@/components/leads/types";

const COLOR_VAR: Record<string, string> = {
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  muted: "var(--fg-3)",
  gold: "var(--gold)",
};

export default function LeadStatsHeader({ rows }: { rows: LeadRow[] }) {
  const total = rows.length;
  const tierA = rows.filter((l) => l.tier === "A").length;
  const inTalks = rows.filter((l) => ["contactado", "demo", "propuesta"].includes(l.status)).length;
  const won = rows.filter((l) => l.status === "ganado").length;

  // "Seguimientos pendientes" depende de la fecha de hoy → cliente, tras montar (evita desajuste SSR).
  const [due, setDue] = React.useState<number | null>(null);
  React.useEffect(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    setDue(rows.filter((l) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) <= end && l.status !== "ganado" && l.status !== "perdido" && l.status !== "descartado").length);
  }, [rows]);

  const funnel = LEAD_STATUS_FLOW.map((s) => ({ s, n: rows.filter((l) => l.status === s).length }));
  const maxFunnel = Math.max(...funnel.map((f) => f.n), 1);

  const byVertical = groupTop(rows, (l) => VERTICAL_LABEL[l.vertical] || l.vertical || "Otro", 6);
  const byZone = groupTop(rows.filter((l) => l.zone), (l) => l.zone, 6);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Leads totales" value={total} icon="users" accent="ruby" />
        <StatTile label="Tier A (calientes)" value={tierA} icon="fire" accent="gold" />
        <StatTile label="En conversación" value={inTalks} icon="chat" accent="violet" />
        <StatTile label="Seguimientos hoy" value={due ?? "—"} icon="bell" accent={due ? "warning" : "success"} />
      </div>

      <div className="ruby-grid ruby-grid-3">
        <div className="ruby-card" style={{ padding: 18 }}>
          <h3 className="ruby-detail-h">Pipeline</h3>
          <div className="ruby-funnel">
            {funnel.map((f) => (
              <div key={f.s} className="ruby-funnel-row">
                <span className="ruby-funnel-label">{LEAD_STATUS_META[f.s].label}</span>
                <span className="ruby-funnel-track">
                  <span className="ruby-funnel-fill" style={{ width: `${(f.n / maxFunnel) * 100}%`, background: COLOR_VAR[LEAD_STATUS_META[f.s].color] }} />
                </span>
                <span className="ruby-funnel-val">{f.n}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="ruby-card" style={{ padding: 18 }}>
          <h3 className="ruby-detail-h">Por sector</h3>
          {byVertical.length ? <HBar items={byVertical} /> : <Empty />}
        </div>

        <div className="ruby-card" style={{ padding: 18 }}>
          <h3 className="ruby-detail-h">Por zona</h3>
          {byZone.length ? <HBar items={byZone} accent="var(--violet)" /> : <Empty />}
        </div>
      </div>
    </div>
  );
}

function Empty() {
  return <p style={{ fontSize: 13, color: "var(--fg-3)" }}>Sin datos.</p>;
}

function groupTop(rows: LeadRow[], key: (l: LeadRow) => string, top: number) {
  const m = new Map<string, number>();
  for (const l of rows) {
    const k = key(l);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, top);
}
