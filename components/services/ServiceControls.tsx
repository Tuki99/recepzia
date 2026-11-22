"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { toggleService, createService } from "@/app/actions/manage";

export function ToggleServiceButton({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      className={`ruby-toggle ${active ? "is-on" : ""}`}
      disabled={pending}
      onClick={() => start(async () => { await toggleService(id); router.refresh(); })}
      title={active ? "Desactivar" : "Activar"}
    >
      <span className="ruby-toggle-track"><span className="ruby-toggle-knob" /></span>
    </button>
  );
}

export function NewServiceForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("15");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      await createService({
        name,
        durationMin: parseInt(duration) || 30,
        priceCents: Math.round(parseFloat(price) * 100) || 1500,
      });
      setName(""); setDuration("30"); setPrice("15"); setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button className="ruby-btn ruby-btn-primary" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> Nuevo servicio
      </button>
    );
  }
  return (
    <div className="ruby-card" style={{ width: "100%" }}>
      <div className="ruby-card-head">
        <h2 className="ruby-card-title">Nuevo servicio</h2>
        <button className="ruby-icon-btn" onClick={() => setOpen(false)}><Icon name="x" size={16} /></button>
      </div>
      <div className="ruby-inline-form">
        <input className="ruby-input" style={{ flex: 2, minWidth: 160 }} placeholder="Nombre (ej. Corte degradado)" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="ruby-input" style={{ width: 110 }} type="number" placeholder="Min" value={duration} onChange={(e) => setDuration(e.target.value)} />
        <input className="ruby-input" style={{ width: 110 }} type="number" step="0.5" placeholder="€" value={price} onChange={(e) => setPrice(e.target.value)} />
        <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending || !name.trim()}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
