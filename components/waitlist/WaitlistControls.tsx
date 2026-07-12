"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { createWaitlistEntry, removeFromWaitlist } from "@/app/actions/manage";

export function RemoveWaitlistButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      className="ruby-icon-btn"
      aria-label="Quitar de la lista de espera"
      disabled={pending}
      onClick={() => start(async () => { await removeFromWaitlist(id); router.refresh(); })}
    >
      <Icon name="trash" size={16} />
    </button>
  );
}

interface Option { id: string; name: string }

export function AddWaitlistForm({ services, barbers }: { services: Option[]; barbers: Option[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [barberId, setBarberId] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await createWaitlistEntry({ clientName: name, clientPhone: phone, serviceId, barberId: barberId || null });
      if (!res.ok) { setError(res.error || "No se pudo apuntar"); return; }
      setName(""); setPhone(""); setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button className="ruby-btn ruby-btn-primary" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> Apuntar cliente
      </button>
    );
  }
  return (
    <div className="ruby-card" style={{ width: "100%" }}>
      <div className="ruby-card-head">
        <h2 className="ruby-card-title">Apuntar en lista de espera</h2>
        <button className="ruby-icon-btn" aria-label="Cerrar" onClick={() => setOpen(false)}><Icon name="x" size={16} /></button>
      </div>
      <div className="ruby-inline-form">
        <input className="ruby-input" style={{ flex: 1, minWidth: 140 }} placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del cliente" />
        <input className="ruby-input" style={{ flex: 1, minWidth: 140 }} placeholder="+34 600 00 00 00" value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Teléfono del cliente" />
        <select className="ruby-input" value={serviceId} onChange={(e) => setServiceId(e.target.value)} aria-label="Servicio deseado">
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="ruby-input" value={barberId} onChange={(e) => setBarberId(e.target.value)} aria-label="Barbero preferido">
          <option value="">Cualquier barbero</option>
          {barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending || !name.trim() || !phone.trim() || !serviceId}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}
    </div>
  );
}
