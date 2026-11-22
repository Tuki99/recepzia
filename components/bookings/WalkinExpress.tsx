"use client";
// Walk-in exprés: el que entra por la puerta, apuntado en dos toques.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { createWalkin } from "@/app/actions/bookings";

interface Svc { id: string; name: string; durationMin: number }
interface Bar { id: string; name: string }

export default function WalkinExpress({ services, barbers, staffLabel = "Profesional" }: { services: Svc[]; barbers: Bar[]; staffLabel?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState(services[0]?.id || "");
  const [barberId, setBarberId] = useState(barbers[0]?.id || "");
  const [name, setName] = useState("");
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const res = await createWalkin({ serviceId, barberId, clientName: name });
      if (!res.ok) { toast(("error" in res && res.error) || "No se pudo", { kind: "error" }); return; }
      toast(`Sin cita apuntado a las ${"at" in res ? res.at : ""} ✓`, { kind: "success" });
      setOpen(false); setName("");
      router.refresh();
    });

  if (!open) {
    return (
      <button className="ruby-btn ruby-btn-secondary" onClick={() => setOpen(true)} title="Apuntar a alguien que acaba de entrar, sin cita previa">
        <Icon name="bolt" size={15} /> Sin cita
      </button>
    );
  }
  return (
    <div className="ruby-walkin">
      <select className="ruby-input" value={serviceId} onChange={(e) => setServiceId(e.target.value)} aria-label="Servicio">
        {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.durationMin}min</option>)}
      </select>
      <select className="ruby-input" value={barberId} onChange={(e) => setBarberId(e.target.value)} aria-label={staffLabel}>
        {barbers.map((b) => <option key={b.id} value={b.id}>{b.name.split(" ")[0]}</option>)}
      </select>
      <input className="ruby-input" placeholder="Nombre (opcional)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre del cliente" />
      <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending || !serviceId || !barberId}>
        {pending ? "Apuntando…" : "Ahora ✓"}
      </button>
      <button className="ruby-icon-btn" aria-label="Cerrar" onClick={() => setOpen(false)}><Icon name="x" size={15} /></button>
    </div>
  );
}
