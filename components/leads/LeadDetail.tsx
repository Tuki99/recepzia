"use client";

// Ruby — detalle de lead reutilizable (drawer y página). Pestañas: Resumen, Copy, Actividad.
import * as React from "react";
import { useRouter } from "next/navigation";
import { Icon, Badge } from "@/components/ui";
import CopyButton from "@/components/leads/CopyButton";
import Tooltip from "@/components/ui/Tooltip";
import { useToast } from "@/components/ui/feedback";
import { scoreBreakdown, type LeadSignals } from "@/lib/leads/score";
import { LEAD_STATUS_FLOW, LEAD_STATUS_META, TIER_META, VERTICAL_LABEL, type LeadStatus, type LeadTier } from "@/lib/constants";
import { updateLead, addInteraction, generateLeadCopyAction } from "@/app/admin/leads/actions";
import { CHANNEL_META, INTERACTION_STATUS_LABEL, type LeadRow, type InteractionRow } from "@/components/leads/types";
import EmailComposer from "@/components/leads/EmailComposer";

const SCORE_EXPLAIN: Record<string, string> = {
  "Sin reserva online": "Si cogen las citas a mano (teléfono/DM), Recepzia les quita ese trabajo. Es el dolor principal.",
  "Instagram activo": "Si publican y reciben DMs, ya reciben consultas que se pueden automatizar.",
  "WhatsApp / teléfono": "Tienen un canal directo donde Recepzia puede contestar por ellos.",
  "Pyme pequeña (≤6, 1 local)": "Negocios pequeños deciden rápido y notan más el ahorro de tiempo.",
  "Volumen/reseñas en Google": "Muchas reseñas con buena nota = negocio con tráfico real de clientes.",
  "Señales de saturación": "Indicios de que no dan abasto (responden tarde, preguntan '¿hay hueco?').",
};

function tierColorVar(tier: string) {
  return tier === "A" ? "var(--success)" : tier === "B" ? "var(--gold)" : "var(--fg-3)";
}

function ScoreRing({ score, tier }: { score: number; tier: string }) {
  const size = 92, stroke = 9, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  const col = tierColorVar(tier);
  return (
    <div className="ruby-score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} style={{ transition: "stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="ruby-score-ring-num" style={{ fontSize: 26 }}>
        {score}
        <small>de 100</small>
      </div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" className={`ruby-toggle ${on ? "is-on" : ""}`} onClick={() => onChange(!on)} aria-pressed={on} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
      <span className="ruby-toggle-track"><span className="ruby-toggle-knob" /></span>
      <span style={{ fontSize: 13.5, color: "var(--fg-1)" }}>{label}</span>
    </button>
  );
}

const tabBtn = (active: boolean) => `ruby-tab ${active ? "is-active" : ""}`;

export default function LeadDetail({
  lead,
  interactions,
  variant,
  onChanged,
}: {
  lead: LeadRow;
  interactions: InteractionRow[];
  variant: "drawer" | "page";
  onChanged?: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const changed = React.useCallback(() => { if (onChanged) onChanged(); else router.refresh(); }, [onChanged, router]);
  const [tab, setTab] = React.useState<"resumen" | "copy" | "email" | "actividad">("resumen");
  const [pending, start] = React.useTransition();

  // --- Estado editable (se inicializa desde el lead y se re-sincroniza al cambiar) ---
  const [form, setForm] = React.useState(() => initForm(lead));
  React.useEffect(() => setForm(initForm(lead)), [lead]);
  const dirty = JSON.stringify(form) !== JSON.stringify(initForm(lead));

  const sig: LeadSignals = React.useMemo(() => {
    let extra: LeadSignals = {};
    try { extra = JSON.parse(lead.signals || "{}"); } catch { /* ignore */ }
    return {
      hasOnlineBooking: lead.hasOnlineBooking,
      bookingSystem: lead.bookingSystem,
      igActive: lead.igActive,
      igFollowers: lead.igFollowers,
      hasWhatsapp: lead.hasWhatsapp,
      phone: lead.phone,
      sizeEstimate: lead.sizeEstimate,
      singleLocation: lead.singleLocation,
      googleReviews: lead.googleReviews,
      googleRating: lead.googleRating,
      saturated: extra.saturated,
    };
  }, [lead]);
  const breakdown = scoreBreakdown(sig);

  const tm = TIER_META[lead.tier as LeadTier] || TIER_META.C;
  const sm = LEAD_STATUS_META[lead.status as LeadStatus] || LEAD_STATUS_META.nuevo;

  const save = () =>
    start(async () => {
      const res = await updateLead(lead.id, {
        status: form.status as LeadStatus,
        owner: form.owner,
        notes: form.notes,
        nextFollowUpAt: form.nextFollowUpAt || null,
        phone: form.phone,
        email: form.email,
        website: form.website,
        instagram: form.instagram,
        bookingSystem: form.bookingSystem,
        hasWhatsapp: form.hasWhatsapp,
        igActive: form.igActive,
        hasOnlineBooking: form.hasOnlineBooking,
        singleLocation: form.singleLocation,
        saturated: form.saturated,
        igFollowers: numOrNull(form.igFollowers),
        googleRating: numOrNull(form.googleRating),
        googleReviews: numOrNull(form.googleReviews),
        sizeEstimate: numOrNull(form.sizeEstimate),
      });
      if (res.ok) { toast("Cambios guardados", { kind: "success" }); changed(); }
      else toast("No se pudo guardar", { kind: "error", desc: res.error });
    });

  const genCopy = () =>
    start(async () => {
      const res = await generateLeadCopyAction(lead.id);
      if (res.ok) { toast("Copy generado con IA", { kind: "success" }); changed(); }
      else toast("Error al generar copy", { kind: "error", desc: res.error });
    });

  return (
    <div className={`ruby-lead-detail is-${variant}`}>
      {/* Cabecera compacta */}
      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
        <ScoreRing score={lead.score} tier={lead.tier} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            <Badge color={tm.color}>Tier {tm.label}</Badge>
            <Badge color={sm.color}>{sm.label}</Badge>
            {!lead.hasOnlineBooking && <Badge color="success" size="sm">sin reserva online</Badge>}
            {lead.hasWhatsapp && <Badge color="success" size="sm" icon="whatsapp">WhatsApp</Badge>}
          </div>
          <div style={{ fontSize: 13, color: "var(--fg-2)" }}>
            {VERTICAL_LABEL[lead.vertical] || lead.vertical || "—"}
            {lead.zone ? ` · ${lead.zone}` : ""}{lead.city ? ` · ${lead.city}` : ""}
          </div>
          {lead.googleRating != null && (
            <div style={{ fontSize: 13, color: "var(--fg-2)", marginTop: 2 }}>★ {lead.googleRating}{lead.googleReviews ? ` · ${lead.googleReviews} reseñas` : ""}</div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="ruby-tabs" role="tablist">
        <button className={tabBtn(tab === "resumen")} onClick={() => setTab("resumen")}><Icon name="user" size={15} /> Resumen</button>
        <button className={tabBtn(tab === "copy")} onClick={() => setTab("copy")}>
          <Icon name="sparkle" size={15} /> Copy
          {!lead.copyGeneratedAt && <span className="ruby-tab-dot" title="Sin copy todavía" aria-label="Sin copy todavía" />}
        </button>
        <button className={tabBtn(tab === "email")} onClick={() => setTab("email")}><Icon name="mail" size={15} /> Email</button>
        <button className={tabBtn(tab === "actividad")} onClick={() => setTab("actividad")}><Icon name="chat" size={15} /> Actividad {interactions.length > 0 ? `(${interactions.length})` : ""}</button>
      </div>

      {/* ---- RESUMEN ---- */}
      {tab === "resumen" && (
        <div style={{ display: "grid", gap: 18 }}>
          {/* Gestión */}
          <section>
            <h4 className="ruby-detail-h">Gestión</h4>
            <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
              <label className="ruby-field" style={{ margin: 0 }}>
                <span style={lblStyle}>Estado</span>
                <select className="ruby-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {LEAD_STATUS_FLOW.map((s) => <option key={s} value={s}>{LEAD_STATUS_META[s].label}</option>)}
                </select>
              </label>
              <label className="ruby-field" style={{ margin: 0 }}>
                <span style={lblStyle}>Responsable</span>
                <input className="ruby-input" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} />
              </label>
              <label className="ruby-field" style={{ margin: 0 }}>
                <span style={lblStyle}>Próximo seguimiento</span>
                <input type="date" className="ruby-input" value={form.nextFollowUpAt} onChange={(e) => setForm({ ...form, nextFollowUpAt: e.target.value })} />
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => setForm({ ...form, nextFollowUpAt: isoInDays(0) })}>Hoy</button>
                  <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => setForm({ ...form, nextFollowUpAt: isoInDays(1) })}>Mañana</button>
                  <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => setForm({ ...form, nextFollowUpAt: isoInDays(7) })}>+7 días</button>
                  {form.nextFollowUpAt && <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => setForm({ ...form, nextFollowUpAt: "" })}>Quitar</button>}
                </div>
              </label>
              <div style={{ display: "flex", alignItems: "flex-end", fontSize: 12.5, color: "var(--fg-2)" }}>
                {lead.lastContactedAt ? `Último contacto: ${fmtDate(lead.lastContactedAt)}` : "Sin contactos aún"}
              </div>
            </div>
            <label className="ruby-field" style={{ margin: "12px 0 0" }}>
              <span style={lblStyle}>Notas</span>
              <textarea className="ruby-input" style={{ minHeight: 80 }} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Apunta aquí lo que sepas del negocio…" />
            </label>
          </section>

          {/* Contacto */}
          <section>
            <h4 className="ruby-detail-h">Contacto</h4>
            <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
              <Field label="Teléfono" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
              <Field label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
              <Field label="Web" value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
              <Field label="Instagram (sin @)" value={form.instagram} onChange={(v) => setForm({ ...form, instagram: v })} />
            </div>
            {lead.address && <div style={{ fontSize: 12.5, color: "var(--fg-2)", marginTop: 8 }}><Icon name="mapPin" size={13} /> {lead.address}</div>}
            {lead.sourceUrl && <div style={{ fontSize: 12.5, marginTop: 6 }}><a className="ruby-link" href={lead.sourceUrl} target="_blank" rel="noreferrer">Ver en Google Maps <Icon name="external" size={12} /></a></div>}
          </section>

          {/* Señales + score */}
          <section>
            <h4 className="ruby-detail-h">Señales (afectan al score)</h4>
            <div style={{ display: "grid", gap: 10 }}>
              <Toggle on={!form.hasOnlineBooking} onChange={(v) => setForm({ ...form, hasOnlineBooking: !v })} label="Sin reserva online (lleva las citas a mano)" />
              <Toggle on={form.hasWhatsapp} onChange={(v) => setForm({ ...form, hasWhatsapp: v })} label="Tiene WhatsApp" />
              <Toggle on={form.igActive} onChange={(v) => setForm({ ...form, igActive: v })} label="Instagram activo" />
              <Toggle on={form.singleLocation} onChange={(v) => setForm({ ...form, singleLocation: v })} label="Un solo local" />
              <Toggle on={form.saturated} onChange={(v) => setForm({ ...form, saturated: v })} label="Señales de saturación (no dan abasto)" />
            </div>
            <div className="ruby-grid ruby-grid-2" style={{ gap: 12, marginTop: 12 }}>
              <Field label="Rating Google" value={form.googleRating} onChange={(v) => setForm({ ...form, googleRating: v })} type="number" />
              <Field label="Nº reseñas" value={form.googleReviews} onChange={(v) => setForm({ ...form, googleReviews: v })} type="number" />
              <Field label="Seguidores IG" value={form.igFollowers} onChange={(v) => setForm({ ...form, igFollowers: v })} type="number" />
              <Field label="Empleados (aprox.)" value={form.sizeEstimate} onChange={(v) => setForm({ ...form, sizeEstimate: v })} type="number" />
            </div>

            <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, color: "var(--fg-2)" }}>Cómo se calcula el {lead.score}/100</span>
                <span style={{ fontSize: 11, color: "var(--fg-3)" }}>guarda para recalcular</span>
              </div>
              {breakdown.map((b) => (
                <div key={b.label} className={`ruby-sb-row ${b.active ? "" : "is-off"}`}>
                  <span className="ruby-sb-check"><Icon name={b.active ? "check" : "x"} size={14} stroke={2.4} /></span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    {b.label}
                    <Tooltip content={SCORE_EXPLAIN[b.label] || ""}><Icon name="eye" size={12} className="ruby-mute" /></Tooltip>
                  </span>
                  <span className="ruby-sb-pts">+{b.points}</span>
                </div>
              ))}
            </div>
          </section>

          <div style={{ position: "sticky", bottom: 0, background: "var(--bg-1)", paddingTop: 10, display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button className="ruby-btn ruby-btn-primary" disabled={pending || !dirty} onClick={save}>
              {pending ? "Guardando…" : dirty ? "Guardar cambios" : "Sin cambios"}
            </button>
          </div>
        </div>
      )}

      {/* ---- COPY ---- */}
      {tab === "copy" && (
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, color: "var(--fg-2)" }}>
              {lead.copyGeneratedAt ? `Generado el ${fmtDate(lead.copyGeneratedAt)}` : "Aún sin copy de venta"}
            </span>
            <button className="ruby-btn ruby-btn-gold" disabled={pending} onClick={genCopy}>
              <Icon name="sparkle" size={14} /> {pending ? "Generando…" : lead.copyGeneratedAt ? "Regenerar con IA" : "Generar con IA"}
            </button>
          </div>
          {lead.copyGeneratedAt ? (
            <>
              <CopyBlock title="Mensaje (DM / WhatsApp)" body={lead.dmOpener} copyLabel="Copiar DM" />
              <div className="ruby-card" style={{ padding: 14 }}>
                <div style={blockTitle}>Email</div>
                <p style={{ fontSize: 14, margin: "4px 0", fontWeight: 700 }}>{lead.emailSubject}</p>
                <p style={{ fontSize: 14, margin: "0 0 10px", whiteSpace: "pre-wrap" }}>{lead.emailBody}</p>
                <CopyButton text={`Asunto: ${lead.emailSubject}\n\n${lead.emailBody}`} label="Copiar email" />
              </div>
              <CopyBlock title="Guion de llamada / visita" body={lead.callScript} copyLabel="Copiar guion" />
              <CopyBlock title="Objeción probable + respuesta" body={lead.objection} copyLabel="Copiar" />
            </>
          ) : (
            <div className="ruby-card" style={{ padding: 18, textAlign: "center", color: "var(--fg-2)", fontSize: 13.5 }}>
              Pulsa <b>Generar con IA</b> para crear el mensaje de DM, el email, el guion de llamada y la respuesta a objeciones, personalizados para este negocio.
            </div>
          )}
        </div>
      )}

      {/* ---- EMAIL ---- */}
      {tab === "email" && <EmailComposer lead={lead} onSent={changed} />}

      {/* ---- ACTIVIDAD ---- */}
      {tab === "actividad" && (
        <div style={{ display: "grid", gap: 16 }}>
          <LogActivityForm leadId={lead.id} onLogged={changed} />
          <div>
            <h4 className="ruby-detail-h">Historial</h4>
            {interactions.length === 0 ? (
              <p style={{ fontSize: 13.5, color: "var(--fg-2)" }}>Sin actividad registrada todavía. Apunta arriba una llamada, visita o nota.</p>
            ) : (
              <div>
                {interactions.map((i) => {
                  const cm = CHANNEL_META[i.channel] || { label: i.channel, icon: "chat" };
                  return (
                    <div key={i.id} className="ruby-act">
                      <div className="ruby-act-icon"><Icon name={cm.icon} size={15} /></div>
                      <div className="ruby-act-main">
                        <div className="ruby-act-head">
                          <span className="ruby-act-title">{cm.label} · <span style={{ fontWeight: 400, color: "var(--fg-2)" }}>{INTERACTION_STATUS_LABEL[i.status] || i.status}</span></span>
                          <span className="ruby-act-when">{fmtDateTime(i.occurredAt)}</span>
                        </div>
                        {i.subject && <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{i.subject}</div>}
                        {i.body && <div className="ruby-act-body">{i.body}</div>}
                        <div style={{ fontSize: 11, color: "var(--fg-3)", marginTop: 3 }}>{i.actor}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Subcomponentes ----------
function LogActivityForm({ leadId, onLogged }: { leadId: string; onLogged: () => void }) {
  const toast = useToast();
  const [pending, start] = React.useTransition();
  const [channel, setChannel] = React.useState("call");
  const [status, setStatus] = React.useState("done");
  const [body, setBody] = React.useState("");

  const submit = () =>
    start(async () => {
      const res = await addInteraction(leadId, { channel, status, body, direction: "out" });
      if (res.ok) {
        toast("Actividad registrada", { kind: "success" });
        setBody("");
        onLogged();
      } else toast("No se pudo registrar", { kind: "error", desc: res.error });
    });

  return (
    <div className="ruby-card" style={{ padding: 14 }}>
      <div style={blockTitle}>Registrar actividad</div>
      <div className="ruby-toolbar-row" style={{ margin: "8px 0" }}>
        <select className="ruby-select" value={channel} onChange={(e) => setChannel(e.target.value)}>
          {Object.entries(CHANNEL_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="ruby-select" value={status} onChange={(e) => setStatus(e.target.value)}>
          {Object.entries(INTERACTION_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <textarea className="ruby-input" style={{ minHeight: 64 }} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Qué pasó: «Llamé y me dijo que lo verá la semana que viene»…" />
      <div style={{ marginTop: 8 }}>
        <button className="ruby-btn ruby-btn-primary" disabled={pending} onClick={submit}>
          {pending ? "Guardando…" : "Registrar"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="ruby-field" style={{ margin: 0 }}>
      <span style={lblStyle}>{label}</span>
      <input className="ruby-input" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function CopyBlock({ title, body, copyLabel }: { title: string; body: string; copyLabel: string }) {
  return (
    <div className="ruby-card" style={{ padding: 14 }}>
      <div style={blockTitle}>{title}</div>
      <p style={{ fontSize: 14, margin: "4px 0 10px", whiteSpace: "pre-wrap" }}>{body}</p>
      <CopyButton text={body} label={copyLabel} />
    </div>
  );
}

// ---------- Helpers ----------
const lblStyle: React.CSSProperties = { fontSize: 12, color: "var(--fg-2)", marginBottom: 5, display: "block" };
const blockTitle: React.CSSProperties = { fontSize: 12, color: "var(--fg-2)", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".04em" };

function initForm(l: LeadRow) {
  return {
    status: l.status,
    owner: l.owner,
    notes: l.notes,
    nextFollowUpAt: l.nextFollowUpAt ? l.nextFollowUpAt.slice(0, 10) : "",
    phone: l.phone,
    email: l.email,
    website: l.website,
    instagram: l.instagram,
    bookingSystem: l.bookingSystem,
    hasWhatsapp: l.hasWhatsapp,
    igActive: l.igActive,
    hasOnlineBooking: l.hasOnlineBooking,
    singleLocation: l.singleLocation,
    saturated: (() => { try { return !!JSON.parse(l.signals || "{}").saturated; } catch { return false; } })(),
    googleRating: l.googleRating != null ? String(l.googleRating) : "",
    googleReviews: l.googleReviews != null ? String(l.googleReviews) : "",
    igFollowers: l.igFollowers != null ? String(l.igFollowers) : "",
    sizeEstimate: l.sizeEstimate != null ? String(l.sizeEstimate) : "",
  };
}

function numOrNull(s: string): number | null {
  if (s === "" || s == null) return null;
  const n = Number(String(s).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Fecha ISO (yyyy-mm-dd) a N días desde hoy, para los quick-picks de seguimiento. */
function isoInDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function fmtDate(iso: string) {
  try { return new Date(iso).toLocaleDateString("es-ES"); } catch { return iso; }
}
function fmtDateTime(iso: string) {
  try { return new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch { return iso; }
}
