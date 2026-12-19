"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { createWaitlistEntry, removeFromWaitlist, setWaitlistPriority } from "@/app/actions/manage";

export function RemoveWaitlistButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  const toast = useToast();
  return (
    <button
      className="ruby-icon-btn"
      aria-label="Quitar de la lista de espera"
      disabled={pending}
      onClick={async () => {
        const ok = await confirm({
          title: "¿Quitar de la lista de espera?",
          message: "El cliente dejará de recibir ofertas cuando se libere un hueco.",
          confirmLabel: "Quitar",
          danger: true,
        });
        if (!ok) return;
        start(async () => { await removeFromWaitlist(id); toast("Quitado de la lista de espera"); router.refresh(); });
      }}
    >
      <Icon name="trash" size={16} />
    </button>
  );
}

interface Option { id: string; name: string }

export function PriorityButton({ id, priority }: { id: string; priority: number }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const high = priority > 0;
  return (
    <button
      className="ruby-icon-btn"
      title={high ? "Quitar prioridad" : "Priorizar (recibe las ofertas primero)"}
      aria-label={high ? "Quitar prioridad" : "Priorizar"}
      style={high ? { color: "var(--gold-text)" } : undefined}
      disabled={pending}
      onClick={() => startTransition(async () => { await setWaitlistPriority(id, high ? 0 : 10); router.refresh(); })}
    >
      <Icon name="star" size={16} />
    </button>
  );
}

export function AddWaitlistForm({ services, barbers }: { services: Option[]; barbers: Option[] }) {
  const router = useRouter();
  const toast = useToast();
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
      toast("Apuntado a la lista de espera", { kind: "success" });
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
        <select className="ruby-input" value={barberId} onChange={(e) => setBarberId(e.target.value)} aria-label="Profesional preferido">
          <option value="">Cualquiera del equipo</option>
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
