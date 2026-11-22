"use client";

// Ruby — barra de herramientas del CRM: búsqueda, filtros, orden, vista y exportar.
import * as React from "react";
import Link from "next/link";
import { Icon } from "@/components/ui";
import { LEAD_STATUS_FLOW, LEAD_STATUS_META, VERTICAL_LABEL } from "@/lib/constants";
import type { SortKey } from "@/components/leads/LeadsTable";

export interface Filters {
  q: string;
  tier: string;
  status: string;
  vertical: string;
  zone: string;
  source: string;
  signals: { noBooking: boolean; hasWeb: boolean; hasCopy: boolean; noCopy: boolean; whatsapp: boolean; ig: boolean; followUpDue: boolean };
}

const SORT_OPTS: { key: SortKey; label: string }[] = [
  { key: "score", label: "Score" },
  { key: "reviews", label: "Reseñas" },
  { key: "rating", label: "Rating" },
  { key: "name", label: "Nombre" },
  { key: "created", label: "Fecha alta" },
  { key: "status", label: "Estado" },
];

const SIGNAL_PILLS: { key: keyof Filters["signals"]; label: string }[] = [
  { key: "noBooking", label: "Sin reserva online" },
  { key: "hasWeb", label: "Con web" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "ig", label: "Instagram" },
  { key: "hasCopy", label: "Con copy" },
  { key: "noCopy", label: "Sin copy" },
  { key: "followUpDue", label: "A seguir hoy" },
];

export default function LeadsToolbar({
  filters,
  setFilter,
  toggleSignal,
  view,
  setView,
  sort,
  setSort,
  verticals,
  zones,
  sources,
  onExport,
}: {
  filters: Filters;
  setFilter: (k: keyof Omit<Filters, "signals">, v: string) => void;
  toggleSignal: (k: keyof Filters["signals"]) => void;
  view: "table" | "kanban";
  setView: (v: "table" | "kanban") => void;
  sort: { key: SortKey; dir: "asc" | "desc" };
  setSort: (s: { key: SortKey; dir: "asc" | "desc" }) => void;
  verticals: string[];
  zones: string[];
  sources: string[];
  onExport: () => void;
}) {
  return (
    <div className="ruby-filters" style={{ flexDirection: "column", alignItems: "stretch", gap: 12 }}>
      {/* Fila 1: buscar + vista + acciones */}
      <div className="ruby-toolbar-row" style={{ justifyContent: "space-between" }}>
        <div className="ruby-search" style={{ flex: 1, maxWidth: 380 }}>
          <input
            className="ruby-search-input"
            placeholder="Buscar por nombre, teléfono, zona…"
            value={filters.q}
            onChange={(e) => setFilter("q", e.target.value)}
          />
        </div>
        <div className="ruby-toolbar-row">
          <div className="ruby-segmented ruby-segmented-sm" role="tablist" aria-label="Vista">
            <button className={view === "table" ? "is-active" : ""} onClick={() => setView("table")}><Icon name="list" size={14} /> Tabla</button>
            <button className={view === "kanban" ? "is-active" : ""} onClick={() => setView("kanban")}><Icon name="columns" size={14} /> Tablero</button>
          </div>
          <button className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={onExport}><Icon name="download" size={14} /> Exportar</button>
          <Link href="/admin/leads/import" className="ruby-btn ruby-btn-primary ruby-btn-sm"><Icon name="plus" size={14} /> Importar</Link>
        </div>
      </div>

      {/* Fila 2: selects */}
      <div className="ruby-toolbar-row">
        <select className="ruby-select" value={filters.tier} onChange={(e) => setFilter("tier", e.target.value)} aria-label="Tier">
          <option value="">Todos los tiers</option>
          <option value="A">Tier A</option>
          <option value="B">Tier B</option>
          <option value="C">Tier C</option>
        </select>
        <select className="ruby-select" value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Estado">
          <option value="">Todos los estados</option>
          {LEAD_STATUS_FLOW.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}
        </select>
        <select className="ruby-select" value={filters.vertical} onChange={(e) => setFilter("vertical", e.target.value)} aria-label="Sector">
          <option value="">Todos los sectores</option>
          {verticals.map((v) => <option key={v} value={v}>{VERTICAL_LABEL[v] || v}</option>)}
        </select>
        <select className="ruby-select" value={filters.zone} onChange={(e) => setFilter("zone", e.target.value)} aria-label="Zona">
          <option value="">Todas las zonas</option>
          {zones.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
        {sources.length > 1 && (
          <select className="ruby-select" value={filters.source} onChange={(e) => setFilter("source", e.target.value)} aria-label="Origen">
            <option value="">Todos los orígenes</option>
            {sources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        <div style={{ flex: 1 }} />
        <div className="ruby-toolbar-row" style={{ gap: 6 }}>
          <span style={{ fontSize: 12, color: "var(--fg-2)" }}>Ordenar:</span>
          <select className="ruby-select" value={sort.key} onChange={(e) => setSort({ key: e.target.value as SortKey, dir: sort.dir })} aria-label="Ordenar por">
            {SORT_OPTS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
          <button className="ruby-icon-btn" aria-label="Invertir orden" onClick={() => setSort({ key: sort.key, dir: sort.dir === "asc" ? "desc" : "asc" })}>
            <Icon name={sort.dir === "asc" ? "arrowUp" : "arrowDown"} size={15} />
          </button>
        </div>
      </div>

      {/* Fila 3: señales rápidas */}
      <div className="ruby-pills">
        {SIGNAL_PILLS.map((p) => (
          <button key={p.key} className={`ruby-pill ${filters.signals[p.key] ? "is-active" : ""}`} onClick={() => toggleSignal(p.key)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
