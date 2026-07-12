import { requireTenantContext } from "@/lib/ctx";
import { dayBounds, recentBookingCounts } from "@/lib/queries";
import {
  Avatar,
  Badge,
  StatTile,
  WaveDivider,
  Icon,
  Money,
} from "@/components/ui";
import {
  greetingFor,
  fmtTime,
  eur,
  WEEKDAYS_ABBR,
  type Role,
  type BookingStatus,
} from "@/lib/constants";
import Link from "next/link";

const TL_START = 9; // hora inicio del timeline
const TL_END = 21;

export default async function AgendaPage() {
  const { session, db } = await requireTenantContext();
  const role = session.role as Role;
  const isBarber = role === "barber";
  const now = new Date();
  const { start, end } = dayBounds(0);

  const barberFilter = isBarber && session.barberId ? { barberId: session.barberId } : {};

  const [todays, upcomingNext, barbers, clientCount, spark, pendingCount] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, ...barberFilter },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
    }),
    db.booking.findMany({
      where: { startAt: { gte: now }, status: { in: ["pending", "confirmed"] }, ...barberFilter },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
      take: 6,
    }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.client.count(),
    recentBookingCounts(db, 7),
    db.booking.count({ where: { startAt: { gte: start, lt: end }, status: "pending", ...barberFilter } }),
  ]);

  const active = todays.filter((b) => b.status !== "cancelled");
  const revenue = active.reduce((s, b) => s + b.priceCents, 0);
  const upcoming = upcomingNext;

  // Ocupación aproximada: minutos reservados / minutos disponibles del local hoy
  const barbersToday = isBarber ? 1 : barbers.length;
  const bookedMin = active.reduce((s, b) => s + (b.endAt.getTime() - b.startAt.getTime()) / 60000, 0);
  const capacityMin = barbersToday * (TL_END - TL_START) * 60;
  const occupancy = Math.min(100, Math.round((bookedMin / Math.max(capacityMin, 1)) * 100));

  const greeting = greetingFor(now.getHours());
  const firstName = session.name.split(" ")[0].replace(/[()]/g, "");

  // Timeline: eventos del día (no cancelados)
  const rows = Array.from({ length: TL_END - TL_START }, (_, i) => TL_START + i);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowTop = ((nowMin - TL_START * 60) / 60);
  const showNow = nowMin >= TL_START * 60 && nowMin <= TL_END * 60;

  // Mini semana
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() - d.getDay() + 1 + i); // lunes..domingo
    return d;
  });

  return (
    <div className="ruby-screen">
      {/* Hero */}
      <div className="ruby-hero">
        <div className="ruby-hero-l">
          <div className="ruby-hero-eyebrow">
            <WaveDivider className="ruby-hero-wave" />
            <span>
              {WEEKDAYS_ABBR[now.getDay()]} · {now.getDate()}{" "}
              {["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][now.getMonth()]}
            </span>
          </div>
          <h1 className="ruby-hero-title">
            <span className="ruby-hero-greeting">{greeting},</span>
            <span className="ruby-hero-name">{firstName}</span>
          </h1>
          <p className="ruby-hero-sub">
            {active.length === 0 ? (
              "Hoy no hay citas todavía. Ruby sigue atenta al WhatsApp. 💈"
            ) : (
              <>
                Tienes <strong className="ruby-num">{active.length}</strong>{" "}
                {active.length === 1 ? "cita" : "citas"} hoy
                {pendingCount > 0 && (
                  <>
                    , <strong className="ruby-num">{pendingCount}</strong> por confirmar
                  </>
                )}{" "}
                y <strong className="ruby-num">€{eur(revenue)}</strong> previstos.{" "}
                <span className="ruby-gold">Buen ritmo.</span>
              </>
            )}
          </p>
        </div>
        <div className="ruby-hero-r">
          <div className="ruby-hero-stat">
            <div className="ruby-hero-stat-label">Ocupación de hoy</div>
            <div className="ruby-hero-stat-value">
              <span className="ruby-hero-stat-num">{occupancy}</span>
              <span className="ruby-hero-stat-suffix">%</span>
            </div>
            <div className="ruby-hero-stat-bar">
              <div className="ruby-hero-stat-bar-fill" style={{ width: `${occupancy}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Citas hoy" value={active.length} icon="calendar" accent="ruby" sparkData={spark} />
        <StatTile label="Por confirmar" value={pendingCount} icon="clock" accent="warning" deltaLabel="pendientes" />
        <StatTile label={isBarber ? "Tu jornada" : "Barberos activos"} value={isBarber ? `${active.length}` : barbers.length} icon="team" accent="violet" deltaLabel={isBarber ? "citas asignadas" : "en plantilla"} />
        <StatTile label="Clientes" value={clientCount} icon="heart" accent="gold" deltaLabel="en tu base" />
      </div>

      {/* Próximas citas + Vista semanal */}
      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Próximas citas</h2>
              <p className="ruby-card-sub">Hoy · a partir de ahora</p>
            </div>
            <Link href="/dashboard/bookings" className="ruby-btn ruby-btn-ghost ruby-btn-sm">
              Ver todas <Icon name="chevronR" size={14} />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div style={{ padding: "28px 4px", color: "var(--fg-2)", fontSize: 13 }}>
              No quedan más citas hoy. ✨
            </div>
          ) : (
            <div className="ruby-citas">
              {upcoming.map((b, i) => (
                <div key={b.id} className="ruby-cita" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="ruby-cita-time">
                    <div className="ruby-cita-time-h">{fmtTime(b.startAt)}</div>
                    <div className="ruby-cita-time-dur">
                      {b.startAt.toDateString() === now.toDateString()
                        ? `${b.service.durationMin}m`
                        : `${WEEKDAYS_ABBR[b.startAt.getDay()]} ${b.startAt.getDate()}`}
                    </div>
                  </div>
                  <div className="ruby-cita-bar" style={{ background: b.barber.color }} />
                  <Avatar name={b.client.name} size={40} vip={b.client.vip} />
                  <div className="ruby-cita-main">
                    <div className="ruby-cita-name">{b.client.name}</div>
                    <div className="ruby-cita-meta">
                      <span>{b.service.name}</span>
                      <span className="ruby-cita-dot">·</span>
                      <span style={{ color: b.barber.color }}>{b.barber.name.split(" ")[0]}</span>
                      {b.source === "whatsapp" && (
                        <>
                          <span className="ruby-cita-dot">·</span>
                          <Icon name="whatsapp" size={12} />
                        </>
                      )}
                    </div>
                  </div>
                  <div className="ruby-cita-right">
                    <Badge status={b.status as BookingStatus} size="sm" />
                    <div className="ruby-cita-price">€{eur(b.priceCents)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ruby-card ruby-col-5">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Vista del día</h2>
              <p className="ruby-card-sub">{isBarber ? "Tu agenda" : "Agenda del local"}</p>
            </div>
          </div>

          <div className="ruby-miniweek">
            {weekDays.map((d, i) => {
              const isToday = d.toDateString() === now.toDateString();
              return (
                <div key={i} className={`ruby-miniweek-day ${isToday ? "is-today" : ""}`}>
                  <div className="ruby-miniweek-d">{WEEKDAYS_ABBR[d.getDay()]}</div>
                  <div className="ruby-miniweek-n">{d.getDate()}</div>
                  {isToday && <div className="ruby-miniweek-pulse" />}
                </div>
              );
            })}
          </div>

          <div className="ruby-timeline">
            {rows.map((h, i) => (
              <div key={h} className="ruby-timeline-row">
                <span className="ruby-timeline-h">{String(h).padStart(2, "0")}</span>
                <div className="ruby-timeline-line" />
              </div>
            ))}
            {showNow && (
              <div className="ruby-timeline-now" style={{ top: `calc(${nowTop} * var(--row-h))` }}>
                <span className="ruby-timeline-now-dot" />
                <span className="ruby-timeline-now-line" />
                <span className="ruby-timeline-now-label">{fmtTime(now)}</span>
              </div>
            )}
            {active.map((b) => {
              const m = b.startAt.getHours() * 60 + b.startAt.getMinutes();
              const n = (m - TL_START * 60) / 60;
              if (n < 0 || n > TL_END - TL_START) return null;
              const dur = (b.endAt.getTime() - b.startAt.getTime()) / 3600000;
              return (
                <div
                  key={b.id}
                  className="ruby-timeline-evt"
                  style={{
                    top: `calc(${n} * var(--row-h))`,
                    height: `calc(var(--row-h) * ${Math.max(dur, 0.5)})`,
                    ["--evtc" as string]: b.barber.color,
                  }}
                >
                  <div className="ruby-timeline-evt-time">
                    {fmtTime(b.startAt)} · {b.barber.name.split(" ")[0]}
                  </div>
                  <div className="ruby-timeline-evt-title">
                    {b.client.name.split(" ")[0]} — {b.service.name}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Equipo hoy + Atajos */}
      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        {!isBarber && (
          <section className="ruby-card ruby-col-7">
            <div className="ruby-card-head">
              <div>
                <h2 className="ruby-card-title">Equipo hoy</h2>
                <p className="ruby-card-sub">Citas asignadas</p>
              </div>
              <Link href="/dashboard/staff" className="ruby-btn ruby-btn-ghost ruby-btn-sm">
                Ver barberos <Icon name="chevronR" size={14} />
              </Link>
            </div>
            <div className="ruby-team-today">
              {barbers.map((s) => {
                const count = active.filter((b) => b.barberId === s.id).length;
                const max = Math.max(...barbers.map((bb) => active.filter((b) => b.barberId === bb.id).length), 1);
                return (
                  <div key={s.id} className="ruby-team-row">
                    <Avatar name={s.name} hue={s.hue} size={36} online={s.active} />
                    <div className="ruby-team-meta">
                      <div className="ruby-team-name">{s.name}</div>
                      <div className="ruby-team-role">{s.title}</div>
                    </div>
                    <div className="ruby-team-bar">
                      <div className="ruby-team-bar-fill" style={{ width: `${(count / max) * 100}%`, background: s.color }} />
                    </div>
                    <div className="ruby-team-count">
                      <span className="ruby-num">{count}</span>
                      <span> citas</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className={`ruby-card ruby-card-gold ${isBarber ? "ruby-col-12" : "ruby-col-5"}`}>
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Atajos</h2>
              <p className="ruby-card-sub">Acciones rápidas</p>
            </div>
          </div>
          <div className="ruby-quick-grid">
            <Link href="/dashboard/bookings/new" className="ruby-quick">
              <Icon name="plus" size={18} />
              <span>Nueva reserva</span>
            </Link>
            <Link href="/dashboard/clients" className="ruby-quick">
              <Icon name="user" size={18} />
              <span>Clientes</span>
            </Link>
            <Link href="/dashboard/whatsapp" className="ruby-quick">
              <Icon name="whatsapp" size={18} />
              <span>WhatsApp</span>
            </Link>
            <Link href="/dashboard/whatsapp" className="ruby-quick">
              <Icon name="bolt" size={18} />
              <span>Probar a Ruby</span>
            </Link>
          </div>
          {pendingCount > 0 && (
            <div className="ruby-quick-tip">
              <Icon name="gem" size={14} />
              <span>
                Tienes <strong>{pendingCount} {pendingCount === 1 ? "cita pendiente" : "citas pendientes"}</strong> de confirmar.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
