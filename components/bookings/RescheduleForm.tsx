"use client";
// «Mover de hora» desde la ficha de cita: día, persona y hueco con toques;
// opcionalmente avisa al cliente por WhatsApp.
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { getSlots } from "@/app/actions/bookings";
import { rescheduleBooking } from "@/app/actions/day";

const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function RescheduleForm({
  bookingId,
  serviceId,
  barberId,
  barbers,
  currentYmd,
  clientName,
}: {
  bookingId: string;
  serviceId: string;
  barberId: string;
  barbers: { id: string; name: string }[];
  currentYmd: string;
  clientName: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { ymd: ymd(d), top: i === 0 ? "Hoy" : i === 1 ? "Mañana" : DOW[d.getDay()], num: d.getDate() };
  });
  const [date, setDate] = useState(currentYmd >= ymd(today) ? currentYmd : ymd(today));
  const [who, setWho] = useState(barberId);
  const [slots, setSlots] = useState<{ iso: string; label: string }[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();

  useEffect(() => {
    if (!open) return;
    setChosen(null);
    startLoad(async () => setSlots(await getSlots(who, serviceId, new Date(date + "T12:00:00").toISOString())));
  }, [open, who, date, serviceId]);

  const save = () =>
    startSave(async () => {
      if (!chosen) return;
      const res = await rescheduleBooking({ bookingId, barberId: who, startIso: chosen, notify });
      if (!res.ok) { toast(res.error, { kind: "error" }); return; }
      const extra = res.notified === "sent" ? ` Se lo hemos dicho a ${clientName} por WhatsApp.` : res.notified === "failed" ? ` No se pudo avisar a ${clientName} por WhatsApp: díselo tú.` : "";
      toast(`Cita movida a ${res.label}.${extra}`, { kind: res.notified === "failed" ? "warning" : "success" });
      setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button type="button" className="bk-act is-soft is-wide" onClick={() => setOpen(true)}>
        <Icon name="clock" size={18} /> Mover de hora
      </button>
    );
  }

  return (
    <section className="rs" aria-label="Mover la cita de hora">
      <div className="rs-head">
        <h2 className="nb-q">Mover de hora</h2>
        <button type="button" className="ruby-icon-btn" aria-label="Cerrar" onClick={() => setOpen(false)}><Icon name="x" size={18} /></button>
      </div>
      {barbers.length > 1 && (
        <div className="nb-chips">
          {barbers.map((b) => (
            <button key={b.id} type="button" className={`nb-chip ${b.id === who ? "is-on" : ""}`} aria-pressed={b.id === who} onClick={() => setWho(b.id)}>{b.name.split(" ")[0]}</button>
          ))}
        </div>
      )}
      <div className="rs-days">
        {days.map((d) => (
          <button key={d.ymd} type="button" className={`nb-day ${d.ymd === date ? "is-on" : ""}`} aria-pressed={d.ymd === date} onClick={() => setDate(d.ymd)}>
            <span className="nb-day-t">{d.top}</span>
            <span className="nb-day-n">{d.num}</span>
          </button>
        ))}
      </div>
      <div className="nb-slots-k">{loading ? "Buscando huecos…" : slots.length ? "Huecos libres" : "No hay huecos ese día con esa persona."}</div>
      {slots.length > 0 && (
        <div className="nb-slots">
          {slots.map((s) => (
            <button key={s.iso} type="button" className={`nb-slot ${chosen === s.iso ? "is-on" : ""}`} aria-pressed={chosen === s.iso} onClick={() => setChosen(s.iso)}>{s.label}</button>
          ))}
        </div>
      )}
      <label className="rs-notify">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        <span>Avisar a {clientName} por WhatsApp del cambio</span>
      </label>
      <button type="button" className="ruby-btn ruby-btn-primary nb-submit" disabled={!chosen || saving} onClick={save}>
        {saving ? "Moviendo…" : "Mover la cita"}
      </button>
    </section>
  );
}
