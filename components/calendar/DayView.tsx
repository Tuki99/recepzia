// Vista «Día» de la agenda: una columna por profesional con sus citas, sus
// huecos libres (tocar = dar cita con todo rellenado), lo que Ruby está
// ofreciendo a la lista de espera y las horas en que no trabaja.
// Server component: sin JS en el cliente; en móvil las columnas se deslizan.
import Link from "next/link";
import { operationalColor } from "@/lib/brand";
import { eur } from "@/lib/constants";

export interface DayEvent {
  id: string;
  clientId: string;
  clientName: string;
  vip: boolean;
  service: string;
  startMin: number;
  endMin: number;
  status: string;
  fromWaitlist: boolean;
  priceCents: number;
}
export interface DayColumn {
  barber: { id: string; name: string; color: string };
  /** Tramos de trabajo [inicio, fin) en minutos del día (hora del negocio). */
  work: [number, number][];
  /** Motivo si no trabaja en todo el día (vacaciones, libra…). */
  offNote?: string;
  events: DayEvent[];
  offers: { startMin: number; clientName: string }[];
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Sin confirmar",
  confirmed: "Confirmada",
  completed: "Hecha",
  no_show: "No vino",
};
const MIN_FREE = 20; // un hueco menor no cabe ni una barba

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const ceil15 = (m: number) => Math.ceil(m / 15) * 15;

/** Huecos libres de una columna: dentro de su horario, sin citas, desde «ahora» si es hoy. */
function freeGaps(col: DayColumn, fromMin: number): [number, number][] {
  const busy = col.events.map((e) => [e.startMin, e.endMin] as [number, number]).sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [ws, we] of col.work) {
    let cur = Math.max(ws, fromMin);
    for (const [bs, be] of busy) {
      if (be <= cur || bs >= we) continue;
      if (bs - cur >= MIN_FREE) out.push([cur, bs]);
      cur = Math.max(cur, be);
    }
    if (we - cur >= MIN_FREE) out.push([cur, we]);
  }
  return out;
}

export default function DayView({
  ymd,
  startMin,
  endMin,
  nowMin,
  columns,
  canCreate,
  seesMoney,
  botName = "Ruby",
}: {
  ymd: string;
  startMin: number;
  endMin: number;
  /** Minuto actual si es hoy; null si es un día futuro; -1 si ya pasó (sin huecos que ofrecer). */
  nowMin: number | null;
  columns: DayColumn[];
  canCreate: boolean;
  seesMoney: boolean;
  botName?: string;
}) {
  const span = endMin - startMin;
  const hours: number[] = [];
  for (let h = Math.ceil(startMin / 60); h * 60 < endMin; h++) hours.push(h);
  const top = (m: number) => `calc(${m - startMin} * var(--ppm))`;
  const height = (a: number, b: number) => `calc(${Math.max(b - a, 12)} * var(--ppm))`;
  const freeFrom = nowMin === null ? startMin : ceil15(nowMin);

  return (
    <div className="ruby-day" style={{ ["--cols" as string]: columns.length } as React.CSSProperties}>
      <div className="ruby-day-grid">
        {/* Cabecera */}
        <div className="ruby-day-corner" />
        {columns.map((c) => (
          <div key={c.barber.id} className="ruby-day-head">
            <span className="ruby-day-head-dot" style={{ background: operationalColor(c.barber.color) }} />
            <span className="ruby-day-head-name">{c.barber.name.split(" ")[0]}</span>
            <span className="ruby-day-head-count">{c.offNote ? c.offNote : `${c.events.length} ${c.events.length === 1 ? "cita" : "citas"}`}</span>
          </div>
        ))}

        {/* Horas */}
        <div className="ruby-day-hours" style={{ height: `calc(${span} * var(--ppm))` }}>
          {hours.map((h) => (
            <span key={h} style={{ top: top(h * 60) }}>{String(h).padStart(2, "0")}:00</span>
          ))}
        </div>

        {/* Columnas */}
        {columns.map((c) => {
          // Fuera de horario = rayado (de startMin a endMin, menos los tramos de trabajo)
          const offSegs: [number, number][] = [];
          let cur = startMin;
          for (const [ws, we] of [...c.work].sort((a, b) => a[0] - b[0])) {
            if (ws > cur) offSegs.push([cur, ws]);
            cur = Math.max(cur, we);
          }
          if (cur < endMin) offSegs.push([cur, endMin]);
          const gaps = c.offNote || nowMin === -1 ? [] : freeGaps(c, freeFrom);
          return (
            <div key={c.barber.id} className="ruby-day-col" style={{ height: `calc(${span} * var(--ppm))` }}>
              {hours.map((h) => <span key={h} className="ruby-day-hline" style={{ top: top(h * 60) }} />)}
              {offSegs.map(([a, b]) => (
                <div key={`off-${a}`} className="ruby-day-off" style={{ top: top(a), height: height(a, b) }} aria-hidden="true" />
              ))}

              {gaps.map(([a, b]) => {
                const offer = c.offers.find((o) => o.startMin >= a && o.startMin < b);
                if (offer) {
                  return (
                    <div key={`g-${a}`} className="ruby-day-free is-offer" style={{ top: top(a), height: height(a, b) }}>
                      <span className="ruby-day-free-t">{hhmm(offer.startMin)} · {botName} lo ofrece a {offer.clientName.split(" ")[0]}</span>
                    </div>
                  );
                }
                const label = `Libre ${hhmm(a)}–${hhmm(b)}`;
                return canCreate ? (
                  <Link
                    key={`g-${a}`}
                    href={`/dashboard/bookings/new?barber=${c.barber.id}&date=${ymd}&time=${hhmm(ceil15(a))}`}
                    className="ruby-day-free"
                    style={{ top: top(a), height: height(a, b) }}
                    aria-label={`${label} con ${c.barber.name.split(" ")[0]}: dar cita`}
                  >
                    <span className="ruby-day-free-t">{label}</span>
                    <span className="ruby-day-free-cta">+ Dar cita</span>
                  </Link>
                ) : (
                  <div key={`g-${a}`} className="ruby-day-free" style={{ top: top(a), height: height(a, b) }}>
                    <span className="ruby-day-free-t">{label}</span>
                  </div>
                );
              })}

              {c.events.map((e) => (
                <Link
                  key={e.id}
                  href={`/dashboard/bookings/${e.id}`}
                  className={`ruby-day-evt is-${e.status} ${e.fromWaitlist ? "is-recovered" : ""}`}
                  style={{ top: top(e.startMin), height: height(e.startMin, e.endMin), ["--evtc" as string]: operationalColor(c.barber.color) } as React.CSSProperties}
                  title={`${hhmm(e.startMin)}–${hhmm(e.endMin)} · ${e.clientName} · ${e.service} · ${STATUS_LABEL[e.status] ?? e.status}`}
                >
                  <span className="ruby-day-evt-l1">
                    <b>{hhmm(e.startMin)}</b> {e.clientName}{e.vip ? " ★" : ""}
                  </span>
                  <span className="ruby-day-evt-l2">
                    {e.service}
                    {e.fromWaitlist ? " · recuperada" : e.status !== "confirmed" ? ` · ${STATUS_LABEL[e.status] ?? e.status}` : ""}
                    {seesMoney ? ` · €${eur(e.priceCents)}` : ""}
                  </span>
                </Link>
              ))}

              {nowMin !== null && nowMin >= startMin && nowMin <= endMin && (
                <span className="ruby-day-now" style={{ top: top(nowMin) }} aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
