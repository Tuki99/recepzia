import { requireTenantContext } from "@/lib/ctx";
import QuickStatus from "@/components/bookings/QuickStatus";
import { recentBookingCounts } from "@/lib/queries";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, mondayOfYmd, hourInTz } from "@/lib/dates";
import { loyaltyConfig, nextVisitIsReward } from "@/lib/loyalty";
import { operationalColor } from "@/lib/brand";
import {
  Avatar,
  Badge,
  StatTile,
  WaveDivider,
  Icon,
  Money,
  EmptyState,
} from "@/components/ui";
import {
  fmtTime,
  eur,
  WEEKDAYS_ABBR,
  type Role,
  type BookingStatus,
} from "@/lib/constants";
import Link from "next/link";

const TL_START = 9; // hora inicio del timeline
const TL_END = 21;

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
  const role = session.role as Role;
  const isBarber = role === "barber";
  // "Barberos ven ingresos" (Ajustes): con el toggle OFF, el rol barbero no ve
  // precios ni facturación prevista.
  const seesMoney = !isBarber || tenant.barberSeesRevenue;
  const now = new Date();
  const tz = tenant.timezone;
  const sp = await searchParams;
  // Día seleccionado por URL (?date=YYYY-MM-DD); inválido o ausente → hoy.
  // Los límites del día van en la TZ del TENANT (el contenedor corre en UTC).
  const todayYmd = ymdInTz(now, tz);
  const selectedYmd = parseYmd(sp.date) ?? todayYmd;
  const isToday = selectedYmd === todayYmd;
  const { start, end } = dayBoundsTz(selectedYmd, tz);
  // Piezas de la fecha seleccionada para el display (sin arrastrar horas)
  const selDate = new Date(selectedYmd + "T12:00:00Z");
  const selDow = selDate.getUTCDay();
  const selDayNum = selDate.getUTCDate();
  const selMonth = selDate.getUTCMonth();

  const barberFilter = isBarber ? { barberId: session.barberId || "__sin_vincular__" } : {};

  const { start: todayStart } = dayBoundsTz(todayYmd, tz);
  const [todays, upcomingNext, barbers, clientCount, spark, pendingCount, humanWaiting, recovered, waitingCount, rubyChats, rubyBooked, rubyRecovered] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, ...barberFilter },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
    }),
    db.booking.findMany({
      // Hoy: lo que queda a partir de ahora. Otro día: todas las de ese día.
      where: isToday
        ? { startAt: { gte: now }, status: { in: ["pending", "confirmed"] }, ...barberFilter }
        : { startAt: { gte: start, lt: end }, status: { in: ["pending", "confirmed"] }, ...barberFilter },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
      take: 6,
    }),
    db.barber.findMany({
      where: isBarber
        ? { active: true, id: session.barberId || "__sin_vincular__" }
        : { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    isBarber
      ? db.client.count({ where: { bookings: { some: { barberId: session.barberId || "__sin_vincular__" } } } })
      : db.client.count(),
    recentBookingCounts(db, 7, barberFilter),
    db.booking.count({ where: { startAt: { gte: start, lt: end }, status: "pending", ...barberFilter } }),
    // Las conversaciones de WhatsApp son del negocio, no de un profesional.
    isBarber
      ? Promise.resolve(0)
      : db.waConversation.count({ where: { botPaused: true, unread: { gt: 0 } } }),
    // Dinero recuperado por Ruby este mes (el argumento de venta, en €)
    db.booking.aggregate({
      _count: true,
      _sum: { priceCents: true },
      where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }, ...barberFilter },
    }),
    // «Ruby hoy» y lista de espera: datos del negocio, no de un profesional.
    isBarber ? Promise.resolve(0) : db.waitlist.count({ where: { status: { in: ["waiting", "offered"] } } }),
    isBarber ? Promise.resolve(0) : db.waConversation.count({ where: { messages: { some: { direction: "in", createdAt: { gte: todayStart } } } } }),
    isBarber ? Promise.resolve(0) : db.booking.count({ where: { source: "whatsapp", fromWaitlist: false, createdAt: { gte: todayStart } } }),
    isBarber
      ? Promise.resolve({ _count: 0, _sum: { priceCents: 0 } })
      : db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, createdAt: { gte: todayStart } } }),
  ]);

  const active = todays.filter((b) => b.status !== "cancelled");
  const loyalty = loyaltyConfig(tenant);
  const revenue = active.reduce((s, b) => s + b.priceCents, 0);
  // Lo ya COBRADO hoy — el dato que el dueño mira al echar la persiana
  const doneToday = todays.filter((b) => b.status === "completed");
  const doneRevenue = doneToday.reduce((s, b) => s + b.priceCents, 0);
  const upcoming = upcomingNext;

  // Ocupación aproximada: minutos reservados / minutos disponibles del local hoy
  const barbersToday = isBarber ? 1 : barbers.length;
  const bookedMin = active.reduce((s, b) => s + (b.endAt.getTime() - b.startAt.getTime()) / 60000, 0);
  const capacityMin = barbersToday * (TL_END - TL_START) * 60;
  const occupancy = Math.min(100, Math.round((bookedMin / Math.max(capacityMin, 1)) * 100));

  const agendaTitle = isToday
    ? (isBarber ? "Mi día" : "Hoy")
    : `Agenda del ${WEEKDAYS_ABBR[selDow]} ${selDayNum}`;

  // «Ahora»: la cita en curso o, si no hay, la siguiente de hoy.
  const open = (s: string) => s === "pending" || s === "confirmed";
  const inCourse = isToday ? todays.find((b) => open(b.status) && b.startAt <= now && b.endAt > now) : undefined;
  // (upcoming puede traer citas de mañana: «Ahora» solo mira las de hoy)
  const nowAppt = inCourse ?? (isToday ? upcoming.find((b) => b.startAt < end) : undefined);
  const minsTo = nowAppt ? Math.round((nowAppt.startAt.getTime() - now.getTime()) / 60000) : 0;
  const nowLabel = !nowAppt ? "" : inCourse ? `Ahora · ${fmtTime(nowAppt.startAt)}` : minsTo <= 60 ? `En ${Math.max(minsTo, 1)} min · ${fmtTime(nowAppt.startAt)}` : `Siguiente · ${fmtTime(nowAppt.startAt)}`;
  const rubyRecoveredEur = Math.round((rubyRecovered._sum.priceCents ?? 0) / 100);

  // Timeline: eventos del día (no cancelados). Posiciones en la TZ del tenant.
  const rows = Array.from({ length: TL_END - TL_START }, (_, i) => TL_START + i);
  const nowHour = hourInTz(now, tz);
  const nowTop = nowHour - TL_START;
  const showNow = isToday && nowHour >= TL_START && nowHour <= TL_END;

  // Mini semana clicable: la semana del día SELECCIONADO
  const weekMonday = mondayOfYmd(selectedYmd);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const ymd = addDaysYmd(weekMonday, i);
    const d = new Date(ymd + "T12:00:00Z");
    return { ymd, dow: d.getUTCDay(), num: d.getUTCDate() };
  });

  return (
    <div className="ruby-screen">
      {/* Cabecera compacta: lo importante es «Ahora», justo debajo */}
      <div className="ruby-hero ruby-hero-compact">
        <div className="ruby-hero-l">
          <div className="ruby-hero-eyebrow">
            <WaveDivider className="ruby-hero-wave" />
            <span>
              {WEEKDAYS_ABBR[selDow]} · {selDayNum}{" "}
              {["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][selMonth]}
              {" · "}{tenant.name}
              {!isToday && <span style={{ color: "var(--gold-text)" }}> · viendo otro día</span>}
            </span>
          </div>
          <h1 className="ruby-hero-title">{agendaTitle}</h1>
          <p className="ruby-hero-sub">
            {active.length === 0 ? (
              isToday ? "No hay citas registradas para hoy." : "No hay citas registradas para ese día."
            ) : (
              <>
                {isToday ? "Tienes " : "Ese día hay "}<strong className="ruby-num">{active.length}</strong>{" "}
                {active.length === 1 ? "cita" : "citas"}{isToday ? " hoy" : ""}
                {pendingCount > 0 && (
                  <>
                    , <strong className="ruby-num">{pendingCount}</strong> por confirmar
                  </>
                )}
                {seesMoney && (
                  <>
                    {" "}y <strong className="ruby-num">€{eur(revenue)}</strong> previstos
                  </>
                )}
                {active.length > 0 && <> · <strong className="ruby-num">{occupancy}%</strong> de ocupación</>}
                {seesMoney && doneToday.length > 0 && <> · hecho: <strong className="ruby-num">€{eur(doneRevenue)}</strong></>}
                .
              </>
            )}
          </p>
        </div>
      </div>

      {/* Ahora: el cliente que tienes delante (o el siguiente), con sus botones */}
      {isToday && (
        nowAppt ? (
          <section className="ruby-now" aria-label="Cita actual">
            <div className="ruby-now-main">
              <span className="ruby-now-k">{nowLabel}</span>
              <span className="ruby-now-name">{nowAppt.client.name}{nowAppt.client.vip ? " ★" : ""}</span>
              <span className="ruby-now-meta">
                {nowAppt.service.name} · con {nowAppt.barber.name.split(" ")[0]} · {nowAppt.service.durationMin} min
                {nowAppt.client.visits > 0 ? ` · ${nowAppt.client.visits + 1}.ª visita` : " · primera visita"}
                {loyalty.enabled && nextVisitIsReward(nowAppt.client.visits, loyalty.target) ? ` · 🎁 ${loyalty.reward || "premio de fidelidad"}` : ""}
              </span>
            </div>
            <div className="ruby-now-actions">
              {seesMoney && <span className="ruby-now-price">€{eur(nowAppt.priceCents)}</span>}
              <QuickStatus bookingId={nowAppt.id} clientName={nowAppt.client.name.split(" ")[0]} status={nowAppt.status} />
            </div>
          </section>
        ) : (
          <section className="ruby-now is-empty" aria-label="Cita actual">
            <div className="ruby-now-main">
              <span className="ruby-now-k">Hoy</span>
              <span className="ruby-now-name">No quedan citas hoy</span>
              <span className="ruby-now-meta">{doneToday.length > 0 ? `${doneToday.length} ${doneToday.length === 1 ? "servicio hecho" : "servicios hechos"}${seesMoney ? ` · €${eur(doneRevenue)}` : ""}` : "Día sin citas"}</span>
            </div>
            <div className="ruby-now-actions">
              <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-primary ruby-btn-sm"><Icon name="plus" size={14} /> Nueva cita</Link>
            </div>
          </section>
        )
      )}

      {humanWaiting > 0 && (
        <Link href="/dashboard/whatsapp" className="ruby-quick-tip" style={{ borderColor: "var(--warning)", textDecoration: "none", color: "inherit", display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="chat" size={16} />
          <span>
            <strong>{humanWaiting} {humanWaiting === 1 ? "conversación requiere" : "conversaciones requieren"} atención humana.</strong> El bot está en pausa. Abre WhatsApp para continuar.
          </span>
        </Link>
      )}

      {/* Stat tiles */}
      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Citas hoy" value={active.length} icon="calendar" accent="ruby" sparkData={spark} />
        <StatTile label="Por confirmar" value={pendingCount} icon="clock" accent="warning" deltaLabel="pendientes" />
        <StatTile
          label="Recuperado por Ruby"
          value={
            seesMoney ? (
              <>€<span className="ruby-countup" style={{ ["--n" as string]: Math.round((recovered._sum.priceCents ?? 0) / 100) } as React.CSSProperties} /></>
            ) : (
              recovered._count
            )
          }
          icon="gem"
          accent="gold"
          deltaLabel={recovered._count > 0 ? `${recovered._count} ${recovered._count === 1 ? "hueco rescatado" : "huecos rescatados"} este mes` : "aún sin rescates este mes"}
        />
        {isBarber ? (
          <StatTile label="Clientes" value={clientCount} icon="heart" accent="violet" deltaLabel="en tu base" />
        ) : (
          <Link href="/dashboard/waitlist" style={{ textDecoration: "none", color: "inherit" }}>
            <StatTile label="Esperan hueco" value={waitingCount} icon="bell" accent="violet" deltaLabel="en la lista de espera" />
          </Link>
        )}
      </div>

      {/* Ruby hoy: lo que ha hecho la recepcionista desde las 00:00 */}
      {!isBarber && isToday && (
        <Link href="/dashboard/whatsapp" className="ruby-card ruby-rubytoday">
          <span className="ruby-rubytoday-k"><Icon name="sparkle" size={14} /> Ruby hoy</span>
          <span className="ruby-rubytoday-row">
            <span><strong className="ruby-num">{rubyChats}</strong> {rubyChats === 1 ? "conversación atendida" : "conversaciones atendidas"}</span>
            <span><strong className="ruby-num">{rubyBooked}</strong> {rubyBooked === 1 ? "cita cerrada" : "citas cerradas"} por WhatsApp</span>
            <span><strong className="ruby-num">{rubyRecovered._count}</strong> {rubyRecovered._count === 1 ? "hueco recuperado" : "huecos recuperados"}{rubyRecovered._count > 0 && seesMoney ? ` (€${rubyRecoveredEur})` : ""}</span>
          </span>
          <Icon name="chevronR" size={16} />
        </Link>
      )}

      {/* Próximas citas + Vista semanal */}
      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Próximas citas</h2>
              <p className="ruby-card-sub">{isToday ? "Hoy · a partir de ahora" : `${WEEKDAYS_ABBR[selDow]} ${selDayNum} · todas las del día`}</p>
            </div>
            <Link href="/dashboard/bookings" className="ruby-btn ruby-btn-ghost ruby-btn-sm">
              Ver todas <Icon name="chevronR" size={14} />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              compact
              title={isToday ? "No quedan más citas hoy" : "Sin citas ese día"}
              action={
                <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-secondary ruby-btn-sm">
                  <Icon name="plus" size={13} /> Nueva reserva
                </Link>
              }
            >
              No hay más reservas previstas para este día.
            </EmptyState>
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
                  <div className="ruby-cita-bar" style={{ background: operationalColor(b.barber.color) }} />
                  <Avatar name={b.client.name} size={40} vip={b.client.vip} />
                  <div className="ruby-cita-main">
                    <div className="ruby-cita-name">{b.client.name}</div>
                    <div className="ruby-cita-meta">
                      <span>{b.service.name}</span>
                      <span className="ruby-cita-dot">·</span>
                      <span style={{ color: operationalColor(b.barber.color) }}>{b.barber.name.split(" ")[0]}</span>
                      {b.source === "whatsapp" && (
                        <>
                          <span className="ruby-cita-dot">·</span>
                          <Icon name="whatsapp" size={12} />
                        </>
                      )}
                    </div>
                  </div>
                  <div className="ruby-cita-right">
                    {loyalty.enabled && nextVisitIsReward(b.client.visits, loyalty.target) && (
                      <span title={`Esta visita completa su tarjeta de fidelidad${loyalty.reward ? `: ${loyalty.reward}` : ""}`} style={{ cursor: "help" }}>🎁</span>
                    )}
                    <Badge status={b.status as BookingStatus} size="sm" />
                    {isToday && (b.status === "pending" || b.status === "confirmed") && (
                      <QuickStatus bookingId={b.id} clientName={b.client.name.split(" ")[0]} status={b.status} />
                    )}
                    {seesMoney && <div className="ruby-cita-price">€{eur(b.priceCents)}</div>}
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
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, -1)}`} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Día anterior">◀</Link>
              {!isToday && (
                <Link href="/dashboard" className="ruby-btn ruby-btn-ghost ruby-btn-sm">Hoy</Link>
              )}
              <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, 1)}`} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Día siguiente">▶</Link>
            </div>
          </div>

          <div className="ruby-miniweek">
            {weekDays.map((d) => {
              const isTodayD = d.ymd === todayYmd;
              const isSelected = d.ymd === selectedYmd;
              return (
                <Link key={d.ymd} href={`/dashboard?date=${d.ymd}`} className={`ruby-miniweek-day ${isTodayD ? "is-today" : ""} ${isSelected ? "is-selected" : ""}`}>
                  <div className="ruby-miniweek-d">{WEEKDAYS_ABBR[d.dow]}</div>
                  <div className="ruby-miniweek-n">{d.num}</div>
                  {isTodayD && <div className="ruby-miniweek-pulse" />}
                </Link>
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
            {active.length === 0 && (
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <EmptyState compact image={null} icon="clock" title="Día despejado">
                  Sin citas en la agenda de este día.
                </EmptyState>
              </div>
            )}
            {active.map((b) => {
              const n = hourInTz(b.startAt, tz) - TL_START;
              if (n < 0 || n > TL_END - TL_START) return null;
              const dur = (b.endAt.getTime() - b.startAt.getTime()) / 3600000;
              return (
                <div
                  key={b.id}
                  className="ruby-timeline-evt"
                  style={{
                    top: `calc(${n} * var(--row-h))`,
                    height: `calc(var(--row-h) * ${Math.max(dur, 0.5)})`,
                    ["--evtc" as string]: operationalColor(b.barber.color),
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

      {/* Equipo hoy (los atajos ya están en el menú y en «+ Cita») */}
      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        {!isBarber && (
          <section className="ruby-card ruby-col-12">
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
                      <div className="ruby-team-bar-fill" style={{ width: `${(count / max) * 100}%`, background: operationalColor(s.color) }} />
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
      </div>
    </div>
  );
}
