"use client";
// Ficha admin de un tenant: plan, precio, estado, límite IA, plantillas Meta
// y zona de peligro (borrado definitivo con slug tecleado).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { adminUpdateTenant, adminDeleteTenant } from "@/app/admin/tenants/actions";
import { PLANS, PLAN_IDS, FOUNDER, isPlanId, planOf, priceCentsFor, staffWarning, eurCents } from "@/lib/plans";

interface TenantData {
  id: string;
  slug: string;
  name: string;
  city: string;
  plan: string;
  mrrCents: number;
  status: string;
  botDailyLimit: number | null;
  templates: string;
  trialEndsAt: string | null;
  founder: boolean;
  setupFeeBilled: boolean;
  staffCount: number;
  usage: { month: string; used: number };
}

export default function TenantAdminControls({ tenant }: { tenant: TenantData }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const tpl = (() => { try { return JSON.parse(tenant.templates || "{}"); } catch { return {}; } })();

  const [f, setF] = useState({
    name: tenant.name,
    city: tenant.city,
    // Un plan antiguo (ruby, ruby_pro) se muestra como Equipo, que es como lo trata la app.
    plan: (isPlanId(tenant.plan) ? tenant.plan : planOf(tenant.plan).id) as string,
    founder: tenant.founder,
    setupFeeBilled: tenant.setupFeeBilled,
    mrrEur: (tenant.mrrCents / 100).toFixed(0),
    status: tenant.status,
    botDailyLimit: tenant.botDailyLimit == null ? "" : String(tenant.botDailyLimit),
    offer: tpl.offer || "",
    digest: tpl.digest || "",
    reminder: tpl.reminder || "",
    review: tpl.review || "",
    change: tpl.change || "",
    delay: tpl.delay || "",
    trialEndsAt: tenant.trialEndsAt || "",
  });
  const [slugConfirm, setSlugConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  // Al cambiar de plan o de fundador se rellena el precio que toca (se puede editar después).
  const setPlan = (plan: string) => setF((p) => ({ ...p, plan, founder: p.founder && plan === FOUNDER.plan, mrrEur: String(priceCentsFor(plan, p.founder && plan === FOUNDER.plan) / 100) }));
  const setFounder = (founder: boolean) => setF((p) => ({ ...p, founder, mrrEur: String(priceCentsFor(p.plan, founder) / 100) }));
  const plan = planOf(f.plan);
  const staffWarn = staffWarning(f.plan, tenant.staffCount);

  const save = () =>
    start(async () => {
      setError(null);
      const res = await adminUpdateTenant(tenant.id, {
        name: f.name,
        city: f.city,
        plan: f.plan,
        founder: f.founder,
        setupFeeBilled: f.setupFeeBilled,
        mrrCents: Math.round(Number(f.mrrEur || "0") * 100),
        status: f.status,
        botDailyLimit: f.botDailyLimit.trim() === "" ? null : Number(f.botDailyLimit),
        templates: JSON.stringify({
          ...(f.offer.trim() ? { offer: f.offer.trim() } : {}),
          ...(f.digest.trim() ? { digest: f.digest.trim() } : {}),
          ...(f.reminder.trim() ? { reminder: f.reminder.trim() } : {}),
          ...(f.review.trim() ? { review: f.review.trim() } : {}),
          ...(f.change.trim() ? { change: f.change.trim() } : {}),
          ...(f.delay.trim() ? { delay: f.delay.trim() } : {}),
        }),
        trialEndsAt: f.trialEndsAt || null,
      });
      if (!res.ok) { setError(res.error); return; }
      toast("Negocio actualizado", { kind: "success" });
      router.refresh();
    });

  const remove = async () => {
    const ok = await confirm({
      title: `¿Borrar ${tenant.name} DEFINITIVAMENTE?`,
      message: "Se elimina TODO: clientes, citas, conversaciones, equipo, usuarios y configuración. No hay vuelta atrás salvo restaurar un backup de la base de datos completa.",
      confirmLabel: "Sí, borrar para siempre",
      danger: true,
    });
    if (!ok) return;
    start(async () => {
      const res = await adminDeleteTenant(tenant.id, slugConfirm.trim());
      if (res && !res.ok) { setError(res.error); toast(res.error, { kind: "error" }); }
    });
  };

  return (
    <>
      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Negocio y plan</h2>
            <p className="ruby-card-sub">Identidad, facturación y estado del servicio</p>
          </div>
        </div>
        <div className="ruby-form-2col">
          <div className="ruby-field"><label>Nombre</label><input className="ruby-input" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="ruby-field"><label>Ciudad</label><input className="ruby-input" value={f.city} onChange={(e) => set("city", e.target.value)} /></div>
          <div className="ruby-field">
            <label>Plan</label>
            <select className="ruby-input" value={f.plan} onChange={(e) => setPlan(e.target.value)}>
              {PLAN_IDS.map((id) => (
                <option key={id} value={id}>{PLANS[id].label} · {eurCents(PLANS[id].priceCents)}/mes · {PLANS[id].conversations} conversaciones</option>
              ))}
            </select>
            {!isPlanId(tenant.plan) && <span className="ruby-card-sub">Tenía el plan antiguo «{tenant.plan}»; al guardar pasa a {plan.label}.</span>}
          </div>
          <div className="ruby-field"><label>Precio (€/mes sin IVA)</label><input className="ruby-input" type="number" min={0} value={f.mrrEur} disabled={f.founder} onChange={(e) => set("mrrEur", e.target.value)} /></div>
          <div className="ruby-field">
            <label>
              <input type="checkbox" checked={f.founder} disabled={f.plan !== FOUNDER.plan} onChange={(e) => setFounder(e.target.checked)} />{" "}
              Fundador ({eurCents(FOUNDER.priceCents)}/mes de por vida, solo Equipo, {FOUNDER.seats} plazas)
            </label>
          </div>
          {plan.setupCents > 0 && (
            <div className="ruby-field">
              <label>
                <input type="checkbox" checked={f.setupFeeBilled} onChange={(e) => setF((p) => ({ ...p, setupFeeBilled: e.target.checked }))} />{" "}
                Alta de {eurCents(plan.setupCents)} ya facturada
              </label>
            </div>
          )}
          <div className="ruby-field">
            <label>Conversaciones este mes ({tenant.usage.month})</label>
            <span>{tenant.usage.used} de {plan.conversations}{tenant.usage.used > plan.conversations ? ` · ${tenant.usage.used - plan.conversations} de más` : ""}</span>
            {staffWarn && <span style={{ color: "var(--warning, #B7791F)", fontSize: 13 }}>{staffWarn} No se bloquea nada.</span>}
          </div>
          <div className="ruby-field">
            <label>Estado</label>
            <select className="ruby-input" value={f.status} onChange={(e) => set("status", e.target.value)}>
              <option value="active">Activa</option>
              <option value="trial">Prueba</option>
              <option value="paused">Pausada (bot apagado)</option>
              <option value="churned">Baja (archivada)</option>
            </select>
          </div>
          <div className="ruby-field">
            <label>Límite IA diario (vacío = global)</label>
            <input className="ruby-input" type="number" min={0} placeholder="global" value={f.botDailyLimit} onChange={(e) => set("botDailyLimit", e.target.value)} />
          </div>
          <div className="ruby-field">
            <label>Fin de la prueba</label>
            <input className="ruby-input" type="date" value={f.trialEndsAt} onChange={(e) => set("trialEndsAt", e.target.value)} />
          </div>
        </div>
      </section>

      <section className="ruby-card">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Plantillas de Meta</h2>
            <p className="ruby-card-sub">Nombres EXACTOS de las plantillas aprobadas en WhatsApp Manager (vacío = sin plantilla)</p>
          </div>
        </div>
        <div className="ruby-form-2col">
          <div className="ruby-field"><label>Oferta de hueco (frío)</label><input className="ruby-input" placeholder="oferta_hueco" value={f.offer} onChange={(e) => set("offer", e.target.value)} /></div>
          <div className="ruby-field"><label>Resumen diario</label><input className="ruby-input" placeholder="resumen_diario" value={f.digest} onChange={(e) => set("digest", e.target.value)} /></div>
          <div className="ruby-field"><label>Recordatorio de cita</label><input className="ruby-input" placeholder="recordatorio_cita" value={f.reminder} onChange={(e) => set("reminder", e.target.value)} /></div>
          <div className="ruby-field"><label>Petición de reseña</label><input className="ruby-input" placeholder="pedir_resena" value={f.review} onChange={(e) => set("review", e.target.value)} /></div>
          <div className="ruby-field"><label>Cambio de cita</label><input className="ruby-input" placeholder="cambio_cita" value={f.change} onChange={(e) => set("change", e.target.value)} /></div>
          <div className="ruby-field"><label>Aviso de retraso</label><input className="ruby-input" placeholder="aviso_retraso" value={f.delay} onChange={(e) => set("delay", e.target.value)} /></div>
        </div>
        {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}
        <div style={{ marginTop: 12 }}>
          <button className="ruby-btn ruby-btn-primary" onClick={save} disabled={pending}>
            <Icon name="check" size={15} /> {pending ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </section>

      <section className="ruby-card" style={{ borderColor: "color-mix(in srgb, var(--danger) 40%, var(--border))" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title" style={{ color: "var(--danger)" }}>Zona de peligro</h2>
            <p className="ruby-card-sub">Borra la barbería y TODOS sus datos. Haz un backup antes (se hace uno cada noche a las 04:30).</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input
            className="ruby-input"
            style={{ maxWidth: 260 }}
            placeholder={`Teclea "${tenant.slug}" para confirmar`}
            value={slugConfirm}
            onChange={(e) => setSlugConfirm(e.target.value)}
            aria-label="Confirmación de borrado"
          />
          <button className="ruby-btn ruby-btn-danger" onClick={remove} disabled={pending || slugConfirm.trim() !== tenant.slug}>
            <Icon name="trash" size={15} /> Borrar definitivamente
          </button>
        </div>
      </section>
    </>
  );
}
