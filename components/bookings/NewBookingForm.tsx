"use client";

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

export default function NewBookingForm({ services, barbers, initial, staffLabel = "Barbero" }: { services: Svc[]; barbers: Bar[]; initial?: Initial; staffLabel?: string }) {
  const router = useRouter();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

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
  const [searched, setSearched] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const eligibleBarbers = barbers.filter((b) => !serviceId || b.serviceIds.includes(serviceId));
  const svc = services.find((s) => s.id === serviceId);
  const invalidateSlots = () => {
    setSearched(false);
    setSlots([]);
    setChosen(null);
  };

  const search = () =>
    startLoad(async () => {
      setSearched(true);
      setChosen(null);
      const bId = barberId || eligibleBarbers[0]?.id;
      if (!bId) { setSlots([]); return; }
      const res = await getSlots(bId, serviceId, new Date(date + "T12:00:00").toISOString());
      setSlots(res);
      // Desde un hueco de la agenda: dejar marcada esa hora si sigue libre
      const wanted = prefill.current;
      prefill.current = null;
      if (wanted) {
        const hit = res.find((s) => s.label === wanted);
        if (hit) setChosen(hit.iso);
      }
    });

  // Llegada desde un hueco libre de la agenda: buscar ya los huecos de ese día.
  const prefill = useRef<string | null>(initial?.date && initial?.time ? initial.time : null);
  useEffect(() => {
    if (prefill.current && serviceId) search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () =>
    startSave(async () => {
      setMsg(null);
      if (!chosen) { setMsg("Elige un hueco"); return; }
      if (!clientId && (!name.trim() || !phone.trim())) { setMsg("Nombre y teléfono del cliente"); return; }
      const bId = barberId || eligibleBarbers[0]?.id;
      const res = await createBooking({
        clientId,
        clientName: clientId ? undefined : name,
        clientPhone: clientId ? undefined : phone,
        barberId: bId,
        serviceId,
        startIso: chosen,
        note,
      });
      if (!res.ok) { setMsg(res.error || "Error"); return; }
      router.push("/dashboard/bookings?range=upcoming");
      router.refresh();
    });

  return (
    <div className="ruby-grid ruby-grid-12">
      <section className="ruby-card ruby-col-7">
        <div className="ruby-card-head"><h2 className="ruby-card-title">1 · Servicio y {staffLabel.toLowerCase()}</h2></div>
        <div className="ruby-settings-grid">
          <div className="ruby-field">
            <label>Servicio</label>
            <select className="ruby-input" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setBarberId(""); invalidateSlots(); }}>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.durationMin}min · €{eur(s.priceCents)}</option>)}
            </select>
          </div>
          <div className="ruby-field">
            <label>{staffLabel}</label>
            <select className="ruby-input" value={barberId} onChange={(e) => { setBarberId(e.target.value); invalidateSlots(); }}>
              <option value="">Primero libre</option>
              {eligibleBarbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
            <div className="ruby-field" style={{ margin: 0 }}>
              <label>Día</label>
              <input className="ruby-input" type="date" value={date} min={todayStr} onChange={(e) => { setDate(e.target.value); invalidateSlots(); }} />
            </div>
            <button className="ruby-btn ruby-btn-secondary" onClick={search} disabled={loading}>
              <Icon name="search" size={15} /> {loading ? "Buscando…" : "Buscar huecos"}
            </button>
          </div>
        </div>

        {searched && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 11, color: "var(--fg-2)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>
              {slots.length ? "Huecos disponibles" : "Sin huecos ese día"}
            </div>
            <div className="ruby-slot-grid">
              {slots.map((s) => (
                <button key={s.iso} className={`ruby-slot ${chosen === s.iso ? "is-sel" : ""}`} onClick={() => setChosen(s.iso)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="ruby-card ruby-col-5">
        <div className="ruby-card-head"><h2 className="ruby-card-title">2 · Cliente</h2></div>
        <div className="ruby-settings-grid">
          <div className="ruby-field"><label>Nombre</label><input className="ruby-input" placeholder="Nombre del cliente" value={name} readOnly={!!clientId} onChange={(e) => setName(e.target.value)} /></div>
          {clientId ? (
            <div className="ruby-muted-note">Cliente identificado desde la lista de espera; el teléfono no se envía a este formulario.</div>
          ) : (
            <div className="ruby-field"><label>Teléfono</label><input className="ruby-input" placeholder="+34…" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          )}
          <div className="ruby-field"><label>Nota (opcional)</label><input className="ruby-input" placeholder="Ej.: quiere el degradado más alto" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>

        {svc && chosen && (
          <div className="ruby-recovery" style={{ marginTop: 8, border: "1px solid var(--border-gold)", background: "linear-gradient(135deg, var(--gold-soft), transparent), var(--bg-1)" }}>
            <div className="ruby-recovery-ic" style={{ background: "var(--gold)", color: "#1a1206" }}><Icon name="check" size={20} stroke={2.2} /></div>
            <div className="ruby-recovery-txt">
              <h4>{svc.name} · €{eur(svc.priceCents)}</h4>
              <p>{new Date(chosen).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
            </div>
          </div>
        )}

        {msg && <div className="ruby-auth-error" style={{ marginTop: 12 }}><Icon name="x" size={14} />{msg}</div>}

        <button className="ruby-btn ruby-btn-primary" style={{ width: "100%", justifyContent: "center", marginTop: 16 }} onClick={submit} disabled={saving}>
          {saving ? "Reservando…" : "Confirmar reserva"}
        </button>
      </section>
    </div>
  );
}
