"use client";
// «Voy con retraso»: elige los minutos, ve a quién se avisa y confirma. Los
// mensajes salen por WhatsApp a los siguientes clientes de ese profesional.
import { useState, useTransition } from "react";
import { Icon } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { previewDelay, sendDelay } from "@/app/actions/day";

const OPTIONS = [5, 10, 15, 20, 30, 45];

export default function DelayButton({ barberId, variant = "dark" }: { barberId: string; variant?: "dark" | "light" }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mins, setMins] = useState(15);
  const [who, setWho] = useState<{ name: string; time: string }[] | null>(null);
  const [pending, start] = useTransition();

  const openPanel = () =>
    start(async () => {
      const res = await previewDelay(barberId);
      if (!res.ok) { toast(res.error, { kind: "error" }); return; }
      setWho(res.clients);
      setOpen(true);
    });

  const send = () =>
    start(async () => {
      const res = await sendDelay(barberId, mins);
      if (!res.ok) { toast(res.error, { kind: "error" }); return; }
      toast(
        res.sent ? `Avisados ${res.sent} ${res.sent === 1 ? "cliente" : "clientes"}${res.failed ? ` · ${res.failed} sin entregar: llámales` : ""}` : "No se pudo avisar a nadie por WhatsApp",
        { kind: res.failed ? "warning" : "success" }
      );
      setOpen(false);
    });

  if (!open) {
    return (
      <button type="button" className={`dl-btn is-${variant}`} onClick={openPanel} disabled={pending}>
        <Icon name="clock" size={18} /> {pending ? "Un momento…" : "Voy con retraso"}
      </button>
    );
  }

  return (
    <div className={`dl-panel is-${variant}`} role="group" aria-label="Avisar de un retraso">
      <span className="dl-q">¿Cuánto retraso?</span>
      <div className="dl-opts">
        {OPTIONS.map((m) => (
          <button key={m} type="button" className={`dl-opt ${m === mins ? "is-on" : ""}`} aria-pressed={m === mins} onClick={() => setMins(m)}>{m} min</button>
        ))}
      </div>
      {who && who.length > 0 ? (
        <span className="dl-who">Se avisa por WhatsApp a: {who.map((w) => `${w.name.split(" ")[0]} (${w.time})`).join(", ")}.</span>
      ) : (
        <span className="dl-who">No hay más clientes en las próximas 3 horas: no hace falta avisar a nadie.</span>
      )}
      <div className="dl-actions">
        <button type="button" className="dl-send" onClick={send} disabled={pending || !who?.length}>{pending ? "Avisando…" : "Avisar"}</button>
        <button type="button" className="dl-cancel" onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </div>
  );
}
