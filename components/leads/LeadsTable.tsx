"use client";

// Ruby — tabla de leads con selección múltiple, orden por columna y menú de acciones.
import * as React from "react";
import { Icon, Badge } from "@/components/ui";
import DropdownMenu, { type MenuItem } from "@/components/ui/DropdownMenu";
import { LEAD_STATUS_META, TIER_META, VERTICAL_LABEL, type LeadStatus, type LeadTier } from "@/lib/constants";
import type { LeadRow } from "@/components/leads/types";

import type { SortKey } from "@/lib/leads/filter";
export type { SortKey };

function Check({ on, onClick, label }: { on: boolean; onClick: (e: React.MouseEvent) => void; label: string }) {
  return (
    <span
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      tabIndex={0}
      className={`ruby-checkbox ${on ? "is-checked" : ""}`}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onClick(e as unknown as React.MouseEvent); } }}
    >
      {on && <Icon name="check" size={12} stroke={3} />}
    </span>
  );
}

function SortTh({ label, k, sort, onSort, num }: { label: string; k: SortKey; sort: { key: SortKey; dir: "asc" | "desc" }; onSort: (k: SortKey) => void; num?: boolean }) {
  const active = sort.key === k;
  return (
    <th className={num ? "ruby-num-cell" : ""}>
      <button type="button" className="ruby-th-sort" onClick={() => onSort(k)} aria-label={`Ordenar por ${label}`}>
        {label}
        {active && <Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={11} stroke={2.5} />}
      </button>
    </th>
  );
}

export default function LeadsTable({
  rows,
  selected,
  onToggle,
  onToggleAll,
  allSelected,
  sort,
  onSort,
  onOpen,
  onRowAction,
}: {
  rows: LeadRow[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  allSelected: boolean;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (k: SortKey) => void;
  onOpen: (lead: LeadRow) => void;
  onRowAction: (action: "copyDM" | "gen" | "delete", lead: LeadRow) => void;
}) {
  const menuFor = (l: LeadRow): MenuItem[] => [
    { label: "Ver detalle", icon: "eye", onClick: () => onOpen(l) },
    { label: l.copyGeneratedAt ? "Copiar DM" : "Copiar DM (sin copy)", icon: "send", onClick: () => onRowAction("copyDM", l), disabled: !l.copyGeneratedAt },
    { label: l.copyGeneratedAt ? "Regenerar copy IA" : "Generar copy IA", icon: "sparkle", onClick: () => onRowAction("gen", l) },
    { label: "Borrar", icon: "trash", onClick: () => onRowAction("delete", l), danger: true },
  ];

  return (
    <>
    <div className="ruby-card ruby-table-wrap ruby-desktop-only">
      <table className="ruby-table">
        <thead>
          <tr>
            <th style={{ width: 32 }}>
              <Check on={allSelected} onClick={onToggleAll} label="Seleccionar todo" />
            </th>
            <SortTh label="Negocio" k="name" sort={sort} onSort={onSort} />
            <th>Señales</th>
            <SortTh label="Reseñas" k="reviews" sort={sort} onSort={onSort} num />
            <SortTh label="Estado" k="status" sort={sort} onSort={onSort} />
            <SortTh label="Score" k="score" sort={sort} onSort={onSort} num />
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => {
            const sm = LEAD_STATUS_META[l.status as LeadStatus] || LEAD_STATUS_META.nuevo;
            const tm = TIER_META[l.tier as LeadTier] || TIER_META.C;
            const isSel = selected.has(l.id);
            return (
              <tr key={l.id} style={isSel ? { background: "var(--ruby-soft)" } : undefined}>
                <td onClick={(e) => e.stopPropagation()}>
                  <Check on={isSel} onClick={() => onToggle(l.id)} label={`Seleccionar ${l.businessName}`} />
                </td>
                <td>
                  <button className="ruby-linklike" onClick={() => onOpen(l)} style={{ textAlign: "left" }}>
                    {l.businessName}
                  </button>
                  <div className="ruby-table-cli-phone">
                    {VERTICAL_LABEL[l.vertical] || l.vertical || "—"}
                    {l.zone ? ` · ${l.zone}` : ""}
                    {l.phone ? ` · ${l.phone}` : ""}
                  </div>
                </td>
                <td>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {!l.hasOnlineBooking && <Badge color="success" size="sm">sin reserva</Badge>}
                    {l.hasWhatsapp && <Badge color="success" size="sm" icon="whatsapp">WA</Badge>}
                    {l.igActive && <Badge color="gold" size="sm">IG</Badge>}
                    {l.copyGeneratedAt && <Badge color="muted" size="sm" icon="sparkle">copy</Badge>}
                  </div>
                </td>
                <td className="ruby-num-cell">
                  <div className="ruby-table-sv-meta">
                    {l.googleRating ? `★ ${l.googleRating}` : "—"}
                    {l.googleReviews ? ` · ${l.googleReviews}` : ""}
                  </div>
                </td>
                <td><Badge color={sm.color} size="sm">{sm.label}</Badge></td>
                <td className="ruby-num-cell">
                  <span className="ruby-num" style={{ fontFamily: "var(--font-display)", fontSize: 16, marginRight: 6 }}>{l.score}</span>
                  <Badge color={tm.color} size="sm">{tm.label}</Badge>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu items={menuFor(l)} ariaLabel={`Acciones de ${l.businessName}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>

    {/* Tarjetas en móvil (la tabla de 7 columnas no cabe en un teléfono) */}
    <div className="ruby-mobile-only ruby-leads-cards">
      {rows.map((l) => {
        const sm = LEAD_STATUS_META[l.status as LeadStatus] || LEAD_STATUS_META.nuevo;
        const tm = TIER_META[l.tier as LeadTier] || TIER_META.C;
        const isSel = selected.has(l.id);
        return (
          <div key={l.id} className="ruby-leadcard" style={isSel ? { borderColor: "var(--ruby)" } : undefined}>
            <div className="ruby-leadcard-top">
              <Check on={isSel} onClick={() => onToggle(l.id)} label={`Seleccionar ${l.businessName}`} />
              <button className="ruby-linklike" style={{ flex: 1, textAlign: "left" }} onClick={() => onOpen(l)}>{l.businessName}</button>
              <span className="ruby-num" style={{ fontFamily: "var(--font-display)", fontSize: 16 }}>{l.score}</span>
              <Badge color={tm.color} size="sm">{tm.label}</Badge>
              <DropdownMenu items={menuFor(l)} ariaLabel={`Acciones de ${l.businessName}`} />
            </div>
            <div className="ruby-leadcard-meta">
              {VERTICAL_LABEL[l.vertical] || l.vertical || "—"}{l.zone ? ` · ${l.zone}` : ""}{l.phone ? ` · ${l.phone}` : ""}
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              <Badge color={sm.color} size="sm">{sm.label}</Badge>
              {l.googleRating ? <span className="ruby-table-sv-meta">★ {l.googleRating}{l.googleReviews ? ` · ${l.googleReviews}` : ""}</span> : null}
              {!l.hasOnlineBooking && <Badge color="success" size="sm">sin reserva</Badge>}
              {l.hasWhatsapp && <Badge color="success" size="sm" icon="whatsapp">WA</Badge>}
              {l.copyGeneratedAt && <Badge color="muted" size="sm" icon="sparkle">copy</Badge>}
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}
