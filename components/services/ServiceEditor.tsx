"use client";
import { useBotName } from "@/components/BotName";
// Precio y duración de un servicio, editables en la propia fila.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateService } from "@/app/actions/manage";
import { useToast } from "@/components/ui/feedback";

export default function ServiceEditor({ id, name, priceCents, durationMin }: { id: string; name: string; priceCents: number; durationMin: number }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const botName = useBotName();
  const [price, setPrice] = useState((priceCents / 100).toString());
  const [mins, setMins] = useState(String(durationMin));
  const newCents = Math.round(parseFloat(price.replace(",", ".")) * 100);
  const newMins = parseInt(mins, 10);
  const valid = Number.isFinite(newCents) && newCents >= 0 && Number.isFinite(newMins) && newMins > 0 && newMins <= 600;
  const dirty = newCents !== priceCents || newMins !== durationMin;

  const save = () =>
    start(async () => {
      const patch: { priceCents?: number; durationMin?: number } = {};
      if (newCents !== priceCents) patch.priceCents = newCents;
      if (newMins !== durationMin) patch.durationMin = newMins;
      const res = await updateService(id, patch);
      if (!res.ok) {
        toast("No se pudo guardar", { kind: "error", desc: res.error });
        return;
      }
      toast(`${name} actualizado`, { kind: "success", desc: `${botName} ya ofrece el precio y la duración nuevos.` });
      router.refresh();
    });

  return (
    <div className="sv-edit">
      <label className="sv-field">
        <span>Precio</span>
        <span className="sv-input-wrap">
          <input className="ruby-input sv-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} aria-label={`Precio de ${name} en euros`} />
          <span className="sv-unit">€</span>
        </span>
      </label>
      <label className="sv-field">
        <span>Duración</span>
        <span className="sv-input-wrap">
          <input className="ruby-input sv-input" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} aria-label={`Duración de ${name} en minutos`} />
          <span className="sv-unit">min</span>
        </span>
      </label>
      {dirty && (
        <span className="sv-actions">
          <button type="button" className="ruby-btn ruby-btn-primary ruby-btn-sm" onClick={save} disabled={pending || !valid}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
          <button
            type="button"
            className="ruby-btn ruby-btn-ghost ruby-btn-sm"
            onClick={() => { setPrice((priceCents / 100).toString()); setMins(String(durationMin)); }}
            disabled={pending}
          >
            Deshacer
          </button>
        </span>
      )}
    </div>
  );
}
