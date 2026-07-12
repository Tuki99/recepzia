"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { updateTenantSettings } from "@/app/actions/manage";

interface ShopData {
  name: string;
  tagline: string;
  phone: string;
  address: string;
  city: string;
  primaryColor: string;
  accentColor: string;
  waitlistEnabled: boolean;
  depositEnabled: boolean;
  barberSeesRevenue: boolean;
}

function Toggle({ on, onClick, label, desc }: { on: boolean; onClick: () => void; label: string; desc: string }) {
  return (
    <div className="ruby-setting-row">
      <div className="ruby-setting-info">
        <h4>{label}</h4>
        <p>{desc}</p>
      </div>
      <button type="button" className={`ruby-toggle ${on ? "is-on" : ""}`} onClick={onClick}>
        <span className="ruby-toggle-track"><span className="ruby-toggle-knob" /></span>
      </button>
    </div>
  );
}

export default function SettingsForm({ initial }: { initial: ShopData }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof ShopData>(k: K, v: ShopData[K]) => setS((p) => ({ ...p, [k]: v }));

  const save = () =>
    start(async () => {
      await updateTenantSettings(s);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      router.refresh();
    });

  return (
    <div className="ruby-grid ruby-grid-12">
      <section className="ruby-card ruby-col-7">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Tu barbería</h2>
            <p className="ruby-card-sub">Datos e identidad que ve el cliente</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <div className="ruby-field"><label>Nombre</label><input className="ruby-input" value={s.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="ruby-field"><label>Eslogan</label><input className="ruby-input" value={s.tagline} onChange={(e) => set("tagline", e.target.value)} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="ruby-field"><label>Teléfono</label><input className="ruby-input" value={s.phone} onChange={(e) => set("phone", e.target.value)} /></div>
            <div className="ruby-field"><label>Ciudad</label><input className="ruby-input" value={s.city} onChange={(e) => set("city", e.target.value)} /></div>
          </div>
          <div className="ruby-field"><label>Dirección</label><input className="ruby-input" value={s.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="ruby-field">
              <label>Color principal</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="color" value={s.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} style={{ width: 44, height: 38, border: "none", borderRadius: 8, background: "none" }} />
                <input className="ruby-input" value={s.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} />
              </div>
            </div>
            <div className="ruby-field">
              <label>Acento (oro)</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="color" value={s.accentColor} onChange={(e) => set("accentColor", e.target.value)} style={{ width: 44, height: 38, border: "none", borderRadius: 8, background: "none" }} />
                <input className="ruby-input" value={s.accentColor} onChange={(e) => set("accentColor", e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ruby-card ruby-col-5">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Cómo trabaja Ruby</h2>
            <p className="ruby-card-sub">Comportamiento del bot y el panel</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <Toggle on={s.waitlistEnabled} onClick={() => set("waitlistEnabled", !s.waitlistEnabled)} label="Recuperación de huecos" desc="Cuando se cancela una cita, Ruby ofrece el hueco al siguiente de la lista de espera." />
          <Toggle on={s.barberSeesRevenue} onClick={() => set("barberSeesRevenue", !s.barberSeesRevenue)} label="Barberos ven ingresos" desc="Si está activo, cada barbero ve su facturación y comisión. Útil para barberos a comisión." />
          <Toggle on={s.depositEnabled} onClick={() => set("depositEnabled", !s.depositEnabled)} label="Pedir señal al reservar" desc="Cobrar un depósito al reservar para reducir ausencias. (Próximamente · requiere pasarela)." />
        </div>
        <div style={{ marginTop: 18, display: "flex", gap: 10, alignItems: "center" }}>
          <button className="ruby-btn ruby-btn-primary" onClick={save} disabled={pending}>
            {pending ? "Guardando…" : "Guardar cambios"}
          </button>
          {saved && <span style={{ color: "var(--success)", fontSize: 13, display: "inline-flex", gap: 4, alignItems: "center" }}><Icon name="check" size={14} stroke={2.4} /> Guardado</span>}
        </div>
      </section>
    </div>
  );
}
