"use client";

// Ruby — workspace del CRM de Leads. Búsqueda/filtros/orden/vista/selección en cliente;
// mutaciones por server action + refresh. Orquesta toolbar, tabla, kanban, drawer y acciones masivas.
import * as React from "react";
import { useRouter } from "next/navigation";
import { Icon, EmptyState } from "@/components/ui";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { LEAD_STATUS_FLOW, LEAD_STATUS_META, VERTICAL_LABEL, type LeadStatus } from "@/lib/constants";
import LeadStatsHeader from "@/components/leads/LeadStatsHeader";
import LeadsToolbar, { type Filters } from "@/components/leads/LeadsToolbar";
import LeadsTable, { type SortKey } from "@/components/leads/LeadsTable";
import LeadsKanban from "@/components/leads/LeadsKanban";
import LeadDrawer from "@/components/leads/LeadDrawer";
import type { LeadRow } from "@/components/leads/types";
import { filterLeads, sortLeads, EMPTY_SIGNALS } from "@/lib/leads/filter";
import {
  updateLeadStatus,
  generateLeadCopyAction,
  deleteLead,
  bulkUpdateLeadStatus,
  bulkGenerateCopy,
  bulkDeleteLeads,
} from "@/app/admin/leads/actions";

const SIGNAL_LABELS: Record<keyof Filters["signals"], string> = {
  noBooking: "Sin reserva online", hasWeb: "Con web", hasCopy: "Con copy", noCopy: "Sin copy", whatsapp: "WhatsApp", ig: "Instagram", followUpDue: "A seguir hoy",
};

export default function LeadsWorkspace({ leads }: { leads: LeadRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();

  const [rows, setRows] = React.useState<LeadRow[]>(leads);
  React.useEffect(() => setRows(leads), [leads]);

  const [filters, setFilters] = React.useState<Filters>({ q: "", tier: "", status: "", vertical: "", zone: "", source: "", signals: EMPTY_SIGNALS });
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "score", dir: "desc" });
  const [view, setView] = React.useState<"table" | "kanban">("table");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const verticals = React.useMemo(() => [...new Set(rows.map((l) => l.vertical).filter(Boolean))].sort(), [rows]);
  const zones = React.useMemo(() => [...new Set(rows.map((l) => l.zone).filter(Boolean))].sort(), [rows]);
  const sources = React.useMemo(() => [...new Set(rows.map((l) => l.source).filter(Boolean))].sort(), [rows]);

  const setFilter = (k: keyof Omit<Filters, "signals">, v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const toggleSignal = (k: keyof Filters["signals"]) => setFilters((f) => ({ ...f, signals: { ...f.signals, [k]: !f.signals[k] } }));

  const filtered = React.useMemo(
    () => sortLeads(filterLeads(rows, filters), sort.key, sort.dir),
    [rows, filters, sort],
  );

  const filteredIds = React.useMemo(() => filtered.map((l) => l.id), [filtered]);
  const allSelected = filtered.length > 0 && filtered.every((l) => selected.has(l.id));

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setSelected((s) => {
    if (filtered.every((l) => s.has(l.id))) { const n = new Set(s); filteredIds.forEach((id) => n.delete(id)); return n; }
    return new Set([...s, ...filteredIds]);
  });
  const clearSel = () => setSelected(new Set());

  // --- Chips de filtros activos ---
  const chips: { label: string; clear: () => void }[] = [];
  if (filters.tier) chips.push({ label: `Tier ${filters.tier}`, clear: () => setFilter("tier", "") });
  if (filters.status) chips.push({ label: LEAD_STATUS_META[filters.status as LeadStatus]?.label || filters.status, clear: () => setFilter("status", "") });
  if (filters.vertical) chips.push({ label: VERTICAL_LABEL[filters.vertical] || filters.vertical, clear: () => setFilter("vertical", "") });
  if (filters.zone) chips.push({ label: filters.zone, clear: () => setFilter("zone", "") });
  if (filters.source) chips.push({ label: filters.source, clear: () => setFilter("source", "") });
  (Object.keys(filters.signals) as (keyof Filters["signals"])[]).forEach((k) => {
    if (filters.signals[k]) chips.push({ label: SIGNAL_LABELS[k], clear: () => toggleSignal(k) });
  });
  if (filters.q) chips.push({ label: `"${filters.q}"`, clear: () => setFilter("q", "") });
  const clearAll = () => { setFilters({ q: "", tier: "", status: "", vertical: "", zone: "", source: "", signals: EMPTY_SIGNALS }); };

  // --- Mutaciones ---
  const move = (id: string, status: string) => {
    setRows((rs) => rs.map((l) => (l.id === id ? { ...l, status } : l))); // optimista
    start(async () => {
      try {
        await updateLeadStatus(id, status);
        toast(`Movido a ${LEAD_STATUS_META[status as LeadStatus]?.label || status}`, { kind: "success" });
        router.refresh();
      } catch {
        toast("No se pudo mover", { kind: "error" });
        router.refresh();
      }
    });
  };

  const rowAction = async (action: "copyDM" | "gen" | "delete", lead: LeadRow) => {
    if (action === "copyDM") {
      try { await navigator.clipboard.writeText(lead.dmOpener); toast("DM copiado", { kind: "success" }); }
      catch { toast("No se pudo copiar", { kind: "error" }); }
      return;
    }
    if (action === "gen") {
      start(async () => {
        const res = await generateLeadCopyAction(lead.id);
        if (res.ok) { toast("Copy generado", { kind: "success" }); router.refresh(); }
        else toast("Error al generar copy", { kind: "error", desc: res.error });
      });
      return;
    }
    if (action === "delete") {
      const ok = await confirm({ title: `¿Borrar "${lead.businessName}"?`, message: "Se eliminará el lead y su historial. No se puede deshacer.", confirmLabel: "Borrar", danger: true });
      if (!ok) return;
      start(async () => {
        const res = await deleteLead(lead.id);
        if (res.ok) { toast("Lead borrado", { kind: "success" }); setSelected((s) => { const n = new Set(s); n.delete(lead.id); return n; }); router.refresh(); }
        else toast("No se pudo borrar", { kind: "error", desc: res.error });
      });
    }
  };

  // --- Acciones masivas ---
  const bulkStatus = (status: string) => {
    if (!status) return;
    const ids = [...selected];
    start(async () => {
      const res = await bulkUpdateLeadStatus(ids, status);
      if (res.ok) { toast(`${res.count} leads → ${LEAD_STATUS_META[status as LeadStatus]?.label || status}`, { kind: "success" }); clearSel(); router.refresh(); }
      else toast("No se pudo cambiar", { kind: "error", desc: res.error });
    });
  };
  const bulkCopy = async () => {
    const ids = [...selected];
    const ok = await confirm({
      title: `¿Generar copy IA de ${ids.length} ${ids.length === 1 ? "lead" : "leads"}?`,
      message: `Usa OpenAI (${ids.length} ${ids.length === 1 ? "llamada" : "llamadas"}, coste de unos céntimos) y puede tardar un poco.`,
      confirmLabel: "Generar",
    });
    if (!ok) return;
    toast(`Generando copy de ${ids.length} leads…`, { kind: "info" });
    start(async () => {
      const res = await bulkGenerateCopy(ids);
      toast(`Copy: ${res.done} hechos, ${res.failed} fallos`, { kind: res.failed ? "warning" : "success" });
      router.refresh();
    });
  };
  const bulkDelete = async () => {
    const ids = [...selected];
    const ok = await confirm({ title: `¿Borrar ${ids.length} leads?`, message: "Se eliminarán junto con su historial. No se puede deshacer.", confirmLabel: "Borrar todos", danger: true });
    if (!ok) return;
    start(async () => {
      const res = await bulkDeleteLeads(ids);
      if (res.ok) { toast(`${res.count} leads borrados`, { kind: "success" }); clearSel(); router.refresh(); }
      else toast("No se pudo borrar", { kind: "error", desc: res.error });
    });
  };

  const doExport = () => {
    const ids = selected.size ? [...selected] : filteredIds;
    start(async () => {
      try {
        const res = await fetch("/admin/leads/export", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "leads-recepzia.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast(`CSV exportado (${ids.length} leads)`, { kind: "success" });
      } catch {
        toast("No se pudo exportar", { kind: "error" });
      }
    });
  };

  const openLead = openId ? rows.find((l) => l.id === openId) || null : null;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <LeadStatsHeader rows={rows} />

      <LeadsToolbar
        filters={filters}
        setFilter={setFilter}
        toggleSignal={toggleSignal}
        view={view}
        setView={setView}
        sort={sort}
        setSort={setSort}
        verticals={verticals}
        zones={zones}
        sources={sources}
        onExport={doExport}
      />

      {/* Chips + contador */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div className="ruby-fchips">
          {chips.map((c, i) => (
            <span key={i} className="ruby-fchip">
              {c.label}
              <button onClick={c.clear} aria-label={`Quitar ${c.label}`}><Icon name="x" size={12} stroke={2.4} /></button>
            </span>
          ))}
          {chips.length > 0 && <button className="ruby-fchip-clear" onClick={clearAll}>Limpiar todo</button>}
        </div>
        <span className="ruby-result-count">{filtered.length} de {rows.length} leads{pending ? " · guardando…" : ""}</span>
      </div>

      {/* Vista */}
      {filtered.length === 0 ? (
        <div className="ruby-card">
          <EmptyState icon="search" image={null} title="Sin resultados">
            {rows.length === 0 ? "Aún no hay leads. Impórtalos desde el botón Importar." : "Prueba a quitar algún filtro o cambiar la búsqueda."}
          </EmptyState>
          {chips.length > 0 && (
            <div style={{ textAlign: "center", paddingBottom: 24 }}>
              <button className="ruby-btn ruby-btn-secondary" onClick={clearAll}>Limpiar filtros</button>
            </div>
          )}
        </div>
      ) : view === "table" ? (
        <LeadsTable
          rows={filtered}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          allSelected={allSelected}
          sort={sort}
          onSort={(k) => setSort((s) => ({ key: k, dir: s.key === k && s.dir === "desc" ? "asc" : "desc" }))}
          onOpen={(l) => setOpenId(l.id)}
          onRowAction={rowAction}
        />
      ) : (
        <LeadsKanban rows={filtered} onOpen={(l) => setOpenId(l.id)} onMove={move} />
      )}

      {/* Barra de acciones masivas */}
      {selected.size > 0 && (
        <div className="ruby-bulkbar">
          <span className="ruby-bulkbar-count">{selected.size} seleccionados</span>
          <select className="ruby-select" defaultValue="" onChange={(e) => { bulkStatus(e.target.value); e.target.value = ""; }} aria-label="Cambiar estado" style={{ color: "var(--fg-0)" }}>
            <option value="">Cambiar estado…</option>
            {LEAD_STATUS_FLOW.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}
          </select>
          <button className="ruby-btn ruby-btn-gold ruby-btn-sm" disabled={pending} onClick={bulkCopy}><Icon name="sparkle" size={14} /> Copy IA</button>
          <button className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={doExport}><Icon name="download" size={14} /> Exportar</button>
          <button className="ruby-btn ruby-btn-danger ruby-btn-sm" disabled={pending} onClick={bulkDelete}><Icon name="trash" size={14} /> Borrar</button>
          <button className="ruby-icon-btn" aria-label="Quitar selección" onClick={clearSel}><Icon name="x" size={16} /></button>
        </div>
      )}

      <LeadDrawer lead={openLead} onClose={() => setOpenId(null)} />
    </div>
  );
}
