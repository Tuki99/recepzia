"use client";

// Ruby — tablero Kanban del pipeline. Arrastrar y soltar (nativo) + menú "mover a" de respaldo.
import * as React from "react";
import { Badge } from "@/components/ui";
import DropdownMenu, { type MenuItem } from "@/components/ui/DropdownMenu";
import { LEAD_STATUS_FLOW, LEAD_STATUS_META, TIER_META, VERTICAL_LABEL, type LeadStatus, type LeadTier } from "@/lib/constants";
import type { LeadRow } from "@/components/leads/types";

const COLOR_VAR: Record<string, string> = {
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--danger)",
  muted: "var(--fg-3)",
  gold: "var(--gold)",
};

export default function LeadsKanban({
  rows,
  onOpen,
  onMove,
}: {
  rows: LeadRow[];
  onOpen: (lead: LeadRow) => void;
  onMove: (id: string, status: string) => void;
}) {
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overCol, setOverCol] = React.useState<string | null>(null);

  const byStatus = React.useMemo(() => {
    const m: Record<string, LeadRow[]> = {};
    for (const s of LEAD_STATUS_FLOW) m[s] = [];
    for (const l of rows) (m[l.status] || (m[l.status] = [])).push(l);
    return m;
  }, [rows]);

  const drop = (status: string) => {
    if (dragId) onMove(dragId, status);
    setDragId(null);
    setOverCol(null);
  };

  const moveMenu = (l: LeadRow): MenuItem[] =>
    LEAD_STATUS_FLOW.filter((s) => s !== l.status).map((s) => ({
      label: `Mover a ${LEAD_STATUS_META[s].label}`,
      icon: "arrowRight",
      onClick: () => onMove(l.id, s),
    }));

  return (
    <div className="ruby-kanban">
      {LEAD_STATUS_FLOW.map((status) => {
        const meta = LEAD_STATUS_META[status];
        const list = byStatus[status] || [];
        return (
          <div
            key={status}
            className={`ruby-kanban-col ${overCol === status ? "is-over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={() => drop(status)}
          >
            <div className="ruby-kanban-col-head">
              <span className="ruby-kanban-col-dot" style={{ background: COLOR_VAR[meta.color] }} />
              <span className="ruby-kanban-col-title">{meta.label}</span>
              <span className="ruby-kanban-col-count">{list.length}</span>
            </div>
            <div className="ruby-kanban-col-body">
              {list.length === 0 && <div className="ruby-kanban-empty">Suelta aquí</div>}
              {list.map((l) => {
                const tm = TIER_META[l.tier as LeadTier] || TIER_META.C;
                return (
                  <div
                    key={l.id}
                    className={`ruby-kanban-card ${dragId === l.id ? "is-dragging" : ""}`}
                    draggable
                    onDragStart={(e) => { setDragId(l.id); e.dataTransfer.effectAllowed = "move"; }}
                    onDragEnd={() => { setDragId(null); setOverCol(null); }}
                    onClick={() => onOpen(l)}
                  >
                    <div className="ruby-kanban-card-top">
                      <span className="ruby-kanban-card-name">{l.businessName}</span>
                      <div onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu items={moveMenu(l)} ariaLabel={`Mover ${l.businessName}`} />
                      </div>
                    </div>
                    <div className="ruby-kanban-card-meta">
                      <Badge color={tm.color} size="sm">{tm.label}</Badge>
                      <span className="ruby-num" style={{ fontWeight: 700 }}>{l.score}</span>
                      <span>{VERTICAL_LABEL[l.vertical] || l.vertical}</span>
                      {l.zone && <span>· {l.zone}</span>}
                      {!l.hasOnlineBooking && <Badge color="success" size="sm">sin reserva</Badge>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
