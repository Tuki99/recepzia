"use client";
// Nueva cita (v4): servicio → con quién → cuándo → para quién, todo con
// toques. Los huecos se buscan solos al cambiar cualquier dato.
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { getSlots, createBooking } from "@/app/actions/bookings";
import { eur } from "@/lib/constants";

interface Svc { id: string; name: string; durationMin: number; priceCents: number }
interface Bar { id: string; name: string; color: string; serviceIds: string[] }

/** `date` (YYYY-MM-DD) y `time` (HH:mm) llegan al tocar un hueco libre en la
 * agenda: el formulario busca los huecos de ese día y deja marcado ese. */
interface Initial { serviceId?: string; barberId?: string; clientId?: string; clientName?: string; date?: string; time?: string }

const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function NewBookingForm({ services, barbers, initial, staffLabel = "Barbero" }: { services: Svc[]; barbers: Bar[]; initial?: Initial; staffLabel?: string }) {
  const router = useRouter();
  const today = new Date();
  const todayStr = ymd(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { ymd: ymd(d), top: i === 0 ? "Hoy" : i === 1 ? "Mañana" : DOW[d.getDay()], num: d.getDate() };
  });

  const [serviceId, setServiceId] = useState(initial?.serviceId || services[0]?.id || "");
  const [barberId, setBarberId] = useState(initial?.barberId || "");
  const [date, setDate] = useState(initial?.date && initial.date >= todayStr ? initial.date : todayStr);
  const [slots, setSlots] = useState<{ iso: string; label: string }[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const clientId = initial?.clientId;
  const [name, setName] = useState(initial?.clientName || "");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const prefill = useRef<string | null>(initial?.date && initial?.time ? initial.time : null);

  const eligibleBarbers = barbers.filter((b) => !serviceId || b.serviceIds.includes(serviceId));
  const svc = services.find((s) => s.id === serviceId);
  const effectiveBarber = barberId || eligibleBarbers[0]?.id || "";
  const barberName = (id: string) => barbers.find((b) => b.id === id)?.name.split(" ")[0] ?? "";

  // Huecos: se buscan solos al cambiar servicio, profesional o día.
  useEffect(() => {
    if (!serviceId || !effectiveBarber) { setSlots([]); return; }
    setChosen(null);
    startLoad(async () => {
      const res = await getSlots(effectiveBarber, serviceId, new Date(date + "T12:00:00").toISOString());
      setSlots(res);
      const wanted = prefill.current;
      prefill.current = null;
      if (wanted) {
        const hit = res.find((s) => s.label === wanted);
        if (hit) setChosen(hit.iso);
      }
    });
  }, [serviceId, effectiveBarber, date]);

  const submit = () =>
    startSave(async () => {
      setMsg(null);
      if (!chosen) { setMsg("Elige una hora"); return; }
      if (!clientId && (!name.trim() || !phone.trim())) { setMsg("Falta el nombre o el teléfono del cliente"); return; }
      const res = await createBooking({
        clientId,
        clientName: clientId ? undefined : name,
        clientPhone: clientId ? undefined : phone,
        barberId: effectiveBarber,
        serviceId,
        startIso: chosen,
        note,
      });
      if (!res.ok) { setMsg(res.error || "No se pudo reservar"); return; }
      router.push(`/dashboard/calendar?view=day&date=${date}`);
      router.refresh();
    });

  const chosenLabel = chosen ? new Date(chosen).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : null;

  return (
    <div className="nb">
      <section className="nb-step">
        <h2 className="nb-q">¿Qué servicio?</h2>
        <div className="nb-chips">
          {services.map((s) => (
            <button key={s.id} type="button" className={`nb-chip nb-chip-svc ${s.id === serviceId ? "is-on" : ""}`} aria-pressed={s.id === serviceId}
              onClick={() => { setServiceId(s.id); if (barberId && !barbers.find((b) => b.id === barberId)?.serviceIds.includes(s.id)) setBarberId(""); }}>
              <span className="nb-chip-t">{s.name}</span>
              <span className="nb-chip-s">{s.durationMin} min · {eur(s.priceCents)} €</span>
            </button>
          ))}
        </div>
      </section>

      <section className="nb-step">
        <h2 className="nb-q">¿Con quién?</h2>
        <div className="nb-chips">
          <button type="button" className={`nb-chip ${!barberId ? "is-on" : ""}`} aria-pressed={!barberId} onClick={() => setBarberId("")}>El primero libre</button>
          {eligibleBarbers.map((b) => (
            <button key={b.id} type="button" className={`nb-chip ${b.id === barberId ? "is-on" : ""}`} aria-pressed={b.id === barberId} onClick={() => setBarberId(b.id)}>{b.name.split(" ")[0]}</button>
          ))}
        </div>
      </section>

      <section className="nb-step">
        <h2 className="nb-q">¿Cuándo?</h2>
        <div className="nb-days">
          {days.map((d) => (
            <button key={d.ymd} type="button" className={`nb-day ${d.ymd === date ? "is-on" : ""}`} aria-pressed={d.ymd === date} onClick={() => setDate(d.ymd)}>
              <span className="nb-day-t">{d.top}</span>
              <span className="nb-day-n">{d.num}</span>
            </button>
          ))}
          <label className="nb-day nb-day-pick" aria-label="Elegir otra fecha">
            <Icon name="calendar" size={20} />
            <input type="date" value={date} min={todayStr} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
        </div>
        <div className="nb-slots-k">{loading ? "Buscando huecos…" : slots.length ? `Huecos libres de ${svc?.durationMin ?? ""} min${barberId ? ` con ${barberName(barberId)}` : ""}` : "No quedan huecos ese día: prueba otro día o con otra persona."}</div>
        {slots.length > 0 && (
          <div className="nb-slots">
            {slots.map((s) => (
              <button key={s.iso} type="button" className={`nb-slot ${chosen === s.iso ? "is-on" : ""}`} aria-pressed={chosen === s.iso} onClick={() => setChosen(s.iso)}>{s.label}</button>
            ))}
          </div>
        )}
      </section>

      <section className="nb-step">
        <h2 className="nb-q">¿Para quién?</h2>
        <div className="nb-fields">
          <div className="ruby-field"><label htmlFor="nb-name">Nombre</label><input id="nb-name" className="ruby-input" placeholder="Nombre y apellido" value={name} readOnly={!!clientId} onChange={(e) => setName(e.target.value)} autoComplete="off" /></div>
          {clientId ? (
            <p className="nb-note">Cliente de la lista de espera: ya tenemos su teléfono.</p>
          ) : (
            <div className="ruby-field"><label htmlFor="nb-phone">Teléfono</label><input id="nb-phone" className="ruby-input" inputMode="tel" placeholder="+34 600 000 000" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" /></div>
          )}
          <div className="ruby-field"><label htmlFor="nb-notes">Nota (opcional)</label><input id="nb-notes" className="ruby-input" placeholder="Ej.: degradado más alto" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>
      </section>

      <div className="nb-footer">
        {msg && <div className="nb-msg" role="alert"><Icon name="x" size={14} /> {msg}</div>}
        <div className="nb-sum">
          {chosen && svc ? (
            <span><strong>{svc.name}</strong> · {chosenLabel}{barberId ? ` · ${barberName(barberId)}` : ""}</span>
          ) : (
            <span>Elige servicio, día y hora</span>
          )}
        </div>
        <button type="button" className="ruby-btn ruby-btn-primary nb-submit" onClick={submit} disabled={saving || !chosen}>
          {saving ? "Reservando…" : "Reservar cita"}
        </button>
      </div>
    </div>
  );
}
