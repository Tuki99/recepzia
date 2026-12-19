"use client";
// Wizard de alta de barbería: el vendedor lo rellena delante del cliente y
// sale con el panel funcionando y las credenciales del dueño en la mano.
import { useState, useTransition } from "react";
import { createTenant, enterTenant } from "@/app/admin/actions";
import { Icon } from "@/components/ui";

interface Svc { name: string; durationMin: number; priceEur: number }
interface Bar { name: string; serviceNames: string[]; days: boolean[]; start: string; end: string }

const DAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"]; // índice UI → weekday real [1,2,3,4,5,6,0]
const UI_TO_WEEKDAY = [1, 2, 3, 4, 5, 6, 0];
const hm2min = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + (m || 0); };

import { VERTICALS, hostForVertical, assistantNameFor } from "@/lib/vertical";

const DEFAULT_SERVICES: Svc[] = [
  { name: "Corte", durationMin: 30, priceEur: 15 },
  { name: "Barba", durationMin: 20, priceEur: 10 },
  { name: "Corte + Barba", durationMin: 45, priceEur: 22 },
];
const newBarber = (): Bar => ({ name: "", serviceNames: [], days: [true, true, true, true, true, true, false], start: "09:30", end: "19:30" });

export default function NewTenantWizard() {
  const [step, setStep] = useState(0);
  const [vertical, setVertical] = useState("barberia");
  const [biz, setBiz] = useState({ name: "", city: "", address: "", phone: "" });
  const [services, setServices] = useState<Svc[]>(DEFAULT_SERVICES);
  const [barbers, setBarbers] = useState<Bar[]>([newBarber()]);
  const [owner, setOwner] = useState({ name: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ tenantId: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const canNext = [
    biz.name.trim().length >= 2,
    services.length > 0 && services.every((s) => s.name.trim() && s.priceEur >= 0 && s.durationMin >= 5),
    barbers.length > 0 && barbers.every((b) => b.name.trim() && b.days.some(Boolean)),
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.email),
    true,
  ][step];

  const submit = () =>
    startTransition(async () => {
      setError(null);
      const res = await createTenant({
        vertical,
        name: biz.name, city: biz.city, address: biz.address, phone: biz.phone,
        services,
        barbers: barbers.map((b) => ({
          name: b.name,
          serviceNames: b.serviceNames,
          week: b.days.flatMap((on, i) => (on ? [{ weekday: UI_TO_WEEKDAY[i], startMin: hm2min(b.start), endMin: hm2min(b.end) }] : [])),
        })),
        owner,
      });
      if (!res.ok) { setError(res.error); return; }
      setDone({ tenantId: res.tenantId, email: res.ownerEmail, password: res.generatedPassword });
    });

  if (done) {
    return (
      <section className="ruby-card" style={{ maxWidth: 620 }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">🎉 {biz.name} ya está en Recepzia, con {assistantNameFor(vertical)}</h2>
            <p className="ruby-card-sub">Entrega estas credenciales al dueño — la contraseña NO se volverá a mostrar</p>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "8px 0 16px" }}>
          <div className="ruby-field"><label>Panel</label><code style={{ fontSize: 14 }}>{hostForVertical(vertical)}</code></div>
          <div className="ruby-field"><label>Email</label><code style={{ fontSize: 14 }}>{done.email}</code></div>
          <div className="ruby-field"><label>Contraseña (guárdala AHORA)</label><code style={{ fontSize: 16, letterSpacing: 1 }}>{done.password}</code></div>
          <button
            className="ruby-btn ruby-btn-ghost"
            onClick={() => { navigator.clipboard.writeText(`Panel: ${hostForVertical(vertical)}\nEmail: ${done.email}\nContraseña: ${done.password}`); setCopied(true); }}
          >
            <Icon name="check" size={15} /> {copied ? "Copiado ✓" : "Copiar credenciales"}
          </button>
        </div>
        <div style={{ display: "flex", gap: 8, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
          <button className="ruby-btn ruby-btn-primary" onClick={() => startTransition(() => enterTenant(done.tenantId))}>
            Entrar a su panel →
          </button>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--fg-2)", marginTop: 12 }}>
          Siguiente paso con el cliente: entrar al panel → WhatsApp → conectar su número de Meta. Y activar fidelidad/resumen diario en Ajustes si los quiere.
        </p>
      </section>
    );
  }

  const TITLES = ["El negocio", "Servicios y precios", "El equipo y sus horarios", "El dueño", "Revisar y crear"];

  return (
    <section className="ruby-card" style={{ maxWidth: 720 }}>
      <div className="ruby-card-head">
        <div>
          <h2 className="ruby-card-title">Paso {step + 1} de 5 · {TITLES[step]}</h2>
          <p className="ruby-card-sub">Alta completa en unos minutos</p>
        </div>
      </div>

      {step === 0 && (
        <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
          <div className="ruby-field" style={{ gridColumn: "1 / -1" }}>
            <label>Tipo de negocio</label>
            <select
              className="ruby-input"
              value={vertical}
              onChange={(e) => {
                setVertical(e.target.value);
                const v = VERTICALS[e.target.value];
                if (v) setServices(v.wizardServices.map((x) => ({ ...x })));
              }}
            >
              {Object.values(VERTICALS).map((v) => <option key={v.key} value={v.key}>{v.emoji} {v.label}</option>)}
            </select>
          </div>
          <div className="ruby-field" style={{ gridColumn: "1 / -1" }}><label>Nombre del negocio *</label><input className="ruby-input" value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} placeholder="Nombre comercial" /></div>
          <div className="ruby-field"><label>Ciudad</label><input className="ruby-input" value={biz.city} onChange={(e) => setBiz({ ...biz, city: e.target.value })} /></div>
          <div className="ruby-field"><label>Teléfono</label><input className="ruby-input" value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} /></div>
          <div className="ruby-field" style={{ gridColumn: "1 / -1" }}><label>Dirección</label><input className="ruby-input" value={biz.address} onChange={(e) => setBiz({ ...biz, address: e.target.value })} /></div>
        </div>
      )}

      {step === 1 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {services.map((s, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input className="ruby-input" style={{ flex: 2 }} value={s.name} placeholder="Servicio" onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <input className="ruby-input" style={{ width: 90 }} type="number" min={5} value={s.durationMin} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, durationMin: Number(e.target.value) } : x)))} />
              <span style={{ fontSize: 12, color: "var(--fg-2)" }}>min</span>
              <input className="ruby-input" style={{ width: 90 }} type="number" min={0} step={0.5} value={s.priceEur} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, priceEur: Number(e.target.value) } : x)))} />
              <span style={{ fontSize: 12, color: "var(--fg-2)" }}>€</span>
              <button className="ruby-icon-btn" aria-label="Quitar" onClick={() => setServices(services.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
            </div>
          ))}
          <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setServices([...services, { name: "", durationMin: 30, priceEur: 15 }])}>
            <Icon name="plus" size={14} /> Añadir servicio
          </button>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {barbers.map((b, i) => (
            <div key={i} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input className="ruby-input" style={{ flex: 1 }} value={b.name} placeholder="Nombre del profesional" onChange={(e) => setBarbers(barbers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                {barbers.length > 1 && (
                  <button className="ruby-icon-btn" aria-label="Quitar" onClick={() => setBarbers(barbers.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
                )}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>Días:</span>
                {DAY_LABELS.map((d, di) => (
                  <button key={d} className={`ruby-pill ${b.days[di] ? "is-active" : ""}`} onClick={() => setBarbers(barbers.map((x, j) => (j === i ? { ...x, days: x.days.map((v, k) => (k === di ? !v : v)) } : x)))}>
                    {d}
                  </button>
                ))}
                <span style={{ fontSize: 12, color: "var(--fg-2)", marginLeft: 8 }}>de</span>
                <input className="ruby-input" style={{ width: 100 }} type="time" step={900} value={b.start} onChange={(e) => setBarbers(barbers.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} />
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>a</span>
                <input className="ruby-input" style={{ width: 100 }} type="time" step={900} value={b.end} onChange={(e) => setBarbers(barbers.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} />
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--fg-2)" }}>Hace:</span>
                {services.filter((s) => s.name.trim()).map((s) => {
                  const on = b.serviceNames.includes(s.name);
                  return (
                    <button key={s.name} className={`ruby-pill ${on ? "is-active" : ""}`} onClick={() => setBarbers(barbers.map((x, j) => (j === i ? { ...x, serviceNames: on ? x.serviceNames.filter((n) => n !== s.name) : [...x.serviceNames, s.name] } : x)))}>
                      {s.name}
                    </button>
                  );
                })}
                <span style={{ fontSize: 11, color: "var(--fg-3)" }}>(ninguno marcado = los hace todos)</span>
              </div>
            </div>
          ))}
          <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setBarbers([...barbers, newBarber()])}>
            <Icon name="plus" size={14} /> Añadir profesional
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
          <div className="ruby-field"><label>Nombre del dueño</label><input className="ruby-input" value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} /></div>
          <div className="ruby-field"><label>Email (será su usuario) *</label><input className="ruby-input" type="email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} placeholder="dueno@sunegocio.com" /></div>
          <p style={{ gridColumn: "1 / -1", fontSize: 12.5, color: "var(--fg-2)" }}>
            La contraseña se genera automáticamente y se muestra UNA vez al finalizar, para entregársela en mano.
          </p>
        </div>
      )}

      {step === 4 && (
        <div style={{ fontSize: 13.5, display: "flex", flexDirection: "column", gap: 6 }}>
          <div><strong>{biz.name}</strong>{biz.city ? ` · ${biz.city}` : ""}</div>
          <div>{services.length} servicios: {services.map((s) => `${s.name} (${s.priceEur}€)`).join(" · ")}</div>
          <div>{barbers.length} {barbers.length === 1 ? "profesional" : "profesionales"}: {barbers.map((b) => b.name).join(", ")}</div>
          <div>Dueño: {owner.name || "—"} · {owner.email}</div>
          <div style={{ color: "var(--fg-2)", fontSize: 12.5, marginTop: 6 }}>Se crea en modo prueba (trial), sin datos demo. El WhatsApp se conecta después desde su panel.</div>
        </div>
      )}

      {error && <div style={{ color: "var(--danger)", fontSize: 12.5, marginTop: 10 }}>{error}</div>}

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
        <button className="ruby-btn ruby-btn-ghost" disabled={step === 0 || pending} onClick={() => setStep(step - 1)}>← Atrás</button>
        {step < 4 ? (
          <button className="ruby-btn ruby-btn-primary" disabled={!canNext || pending} onClick={() => setStep(step + 1)}>Siguiente →</button>
        ) : (
          <button className="ruby-btn ruby-btn-primary" disabled={pending} onClick={submit}>
            {pending ? "Creando…" : "✨ Crear negocio"}
          </button>
        )}
      </div>
    </section>
  );
}
