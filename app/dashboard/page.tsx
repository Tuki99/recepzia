import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import QuickStatus from "@/components/bookings/QuickStatus";
import DelayButton from "@/components/bookings/DelayButton";
import Onboarding from "@/components/dashboard/Onboarding";
import { onboardingSteps } from "@/lib/onboarding";
import { verticalOf } from "@/lib/vertical";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, hourInTz } from "@/lib/dates";
import { recentBookingCounts } from "@/lib/queries";
import { operationalColor } from "@/lib/brand";
import { Badge, Icon, EmptyState } from "@/components/ui";
import { fmtTime, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";
import Link from "next/link";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const OPEN = (s: string) => s === "pending" || s === "confirmed";

/** Mini gráfico de línea para las cifras (SVG, sin librerías). */
function Spark({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const max = Math.max(1, ...data);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${24 - (v / max) * 20}`).join(" ");
  return (
    <svg className="hk-spark" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Hoy (v5 · panel modular): cifras del día, qué hace cada profesional ahora,
 * la agenda del día en barras y la bandeja de Ruby. En el móvil: cifras
 * deslizables, «en la silla» deslizable y lo siguiente en filas.
 */
export default async function HoyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const isBarber = role === "barber";
  const seesMoney = !isBarber || tenant.barberSeesRevenue;
  const now = new Date();
  const tz = tenant.timezone;
  const sp = await searchParams;
  const todayYmd = ymdInTz(now, tz);
  const selectedYmd = parseYmd(sp.date) ?? todayYmd;
  const isToday = selectedYmd === todayYmd;
  const { start, end } = dayBoundsTz(selectedYmd, tz);
  const lastWeek = dayBoundsTz(addDaysYmd(selectedYmd, -7), tz);
  const selDate = new Date(selectedYmd + "T12:00:00Z");
  const dow = selDate.getUTCDay();
  const dateLabel = `${WEEKDAYS_ABBR[dow]} ${selDate.getUTCDate()} de ${MONTHS[selDate.getUTCMonth()]}`;
  const monthStart = dayBoundsTz(todayYmd.slice(0, 8) + "01", tz).start;

  const barberScope = isBarber ? { barberId: session.barberId || "__sin_vincular__" } : {};

  const [todays, barbers, lastWeekCount, spark, recoveredMonth, waitingCount, conversations] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, status: { not: "cancelled" }, ...barberScope },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
    }),
    db.barber.findMany({
      where: { active: true, ...(isBarber ? { id: session.barberId || "__sin_vincular__" } : {}) },
      orderBy: { sortOrder: "asc" },
      include: { schedules: { where: { weekday: dow } } },
    }),
    db.booking.count({ where: { startAt: { gte: lastWeek.start, lt: lastWeek.end }, status: { not: "cancelled" }, ...barberScope } }),
    recentBookingCounts(db, 14, barberScope),
    db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: monthStart }, ...barberScope } }),
    isBarber ? Promise.resolve(0) : db.waitlist.count({ where: { status: { in: ["waiting", "offered"] } } }),
    isBarber
      ? Promise.resolve([])
      : db.waConversation.findMany({
          orderBy: { lastMessageAt: "desc" },
          take: 5,
          include: { client: { select: { name: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
        }),
  ]);

  const active = todays.filter((b) => b.status !== "no_show");
  const plannedCents = active.reduce((s, b) => s + b.priceCents, 0);
  const doneCents = todays.filter((b) => b.status === "completed").reduce((s, b) => s + b.priceCents, 0);
  const pending = todays.filter((b) => b.status === "pending").length;
  const diff = todays.length - lastWeekCount;

  // Capacidad y ocupación con el horario real de cada profesional hoy
  const minOf = (d: Date) => Math.round(hourInTz(d, tz) * 60);
  const nowMin = isToday ? minOf(now) : 0;
  const workMin = barbers.reduce((s, b) => s + b.schedules.reduce((x, r) => x + (r.endMin - r.startMin), 0), 0);
  const bookedMin = active.reduce((s, b) => s + (b.endAt.getTime() - b.startAt.getTime()) / 60000, 0);
  const occupancy = workMin > 0 ? Math.min(100, Math.round((bookedMin / workMin) * 100)) : 0;
  const remainingWork = barbers.reduce((s, b) => s + b.schedules.reduce((x, r) => x + Math.max(0, r.endMin - Math.max(r.startMin, nowMin)), 0), 0);
  const remainingBooked = active.filter((b) => b.endAt > now).reduce((s, b) => s + (b.endAt.getTime() - Math.max(b.startAt.getTime(), now.getTime())) / 60000, 0);
  const freeMin = Math.max(0, Math.round(remainingWork - remainingBooked));
  const freeLabel = freeMin >= 60 ? `${Math.floor(freeMin / 60)} h ${freeMin % 60 ? `${freeMin % 60} min` : ""}`.trim() : `${freeMin} min`;

  // Cada profesional ahora: en la silla (con su progreso) o su siguiente cita
  const chairs = barbers.map((b) => {
    const mine = todays.filter((k) => k.barberId === b.id);
    const inChair = isToday ? mine.find((k) => OPEN(k.status) && k.startAt <= now && k.endAt > now) : undefined;
    const next = mine.find((k) => OPEN(k.status) && k.startAt > (isToday ? now : start));
    const works = b.schedules.length > 0;
    const progress = inChair ? Math.round(((now.getTime() - inChair.startAt.getTime()) / (inChair.endAt.getTime() - inChair.startAt.getTime())) * 100) : 0;
    const left = inChair ? Math.max(1, Math.round((inChair.endAt.getTime() - now.getTime()) / 60000)) : 0;
    return { b, inChair, next, works, progress, left };
  });
  // Primero quien está en la silla, luego quien tiene algo pendiente y al final quien no trabaja.
  chairs.sort((a, z) => Number(!!z.inChair) - Number(!!a.inChair) || Number(!!z.next) - Number(!!a.next) || Number(z.works) - Number(a.works));
  const upcoming = todays.filter((k) => OPEN(k.status) && (!isToday || k.startAt > now)).slice(0, 6);

  // Agenda en barras: rango del horario del día (9–21 si no hay)
  const ranges = barbers.flatMap((b) => b.schedules.flatMap((r) => [r.startMin, r.endMin]));
  const gStart = ranges.length ? Math.floor(Math.min(...ranges) / 60) * 60 : 9 * 60;
  const gEnd = ranges.length ? Math.ceil(Math.max(...ranges) / 60) * 60 : 21 * 60;
  const span = gEnd - gStart;
  const pct = (m: number) => `${Math.max(0, Math.min(100, ((m - gStart) / span) * 100))}%`;
  const showNow = isToday && nowMin >= gStart && nowMin <= gEnd;
  const hours: number[] = [];
  for (let h = gStart / 60; h < gEnd / 60; h++) hours.push(h);

  const humanWaiting = conversations.filter((c) => c.botPaused && c.unread > 0).length;
  const steps = !isBarber && isToday ? await onboardingSteps(db, tenant, verticalOf(tenant).staffPlural.toLowerCase()) : [];

  return (
    <div className="ruby-screen hk">
      <div className="hk-head">
        <div>
          <h1 className={`ruby-page-title ${isToday ? "is-today" : ""}`}>{isToday ? (isBarber ? "Mi día" : "Hoy") : `Agenda del ${dateLabel}`}</h1>
          <p className="hk-sub">{dateLabel}<span className="hk-shop"> · {tenant.name}</span></p>
        </div>
        <div className="hk-daynav">
          <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, -1)}`} className="ruby-btn ruby-btn-secondary" aria-label="Día anterior"><Icon name="chevronL" size={16} /></Link>
          {!isToday && <Link href="/dashboard" className="ruby-btn ruby-btn-secondary">Hoy</Link>}
          <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, 1)}`} className="ruby-btn ruby-btn-secondary" aria-label="Día siguiente"><Icon name="chevronR" size={16} /></Link>
        </div>
      </div>

      {humanWaiting > 0 && (
        <Link href="/dashboard/whatsapp?f=manual" className="hk-alert">
          <Icon name="chat" size={18} />
          <span><strong>{botName} te necesita:</strong> {humanWaiting} {humanWaiting === 1 ? "chat espera" : "chats esperan"} tu respuesta.</span>
          <Icon name="chevronR" size={16} />
        </Link>
      )}

      {/* Cifras del día */}
      <div className="hk-kpis" role="list">
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">Citas {isToday ? "hoy" : "ese día"}</span>
          <span className="hk-kpi-v ruby-num">{todays.length}</span>
          <Spark data={spark} color="#2C547E" />
          <span className={`hk-kpi-d ${diff > 0 ? "is-up" : diff < 0 ? "is-down" : ""}`}>{diff === 0 ? "como la semana pasada" : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} vs. semana pasada`}{pending ? ` · ${pending} sin confirmar` : ""}</span>
        </div>
        {seesMoney && (
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Facturación prevista</span>
            <span className="hk-kpi-v ruby-num">{eur(plannedCents)} €</span>
            <span className="hk-bar"><i style={{ width: `${plannedCents ? Math.round((doneCents / plannedCents) * 100) : 0}%` }} /></span>
            <span className="hk-kpi-d">{eur(doneCents)} € ya cobrados</span>
          </div>
        )}
        <div className="hk-kpi is-gold" role="listitem">
          <span className="hk-kpi-l">Recuperado por {botName} · {MONTHS[now.getMonth()]}</span>
          <span className="hk-kpi-v ruby-num">{seesMoney ? `${eur(recoveredMonth._sum.priceCents ?? 0)} €` : recoveredMonth._count}</span>
          <span className="hk-kpi-d">{recoveredMonth._count} {recoveredMonth._count === 1 ? "hueco rescatado" : "huecos rescatados"}{waitingCount ? ` · ${waitingCount} en espera` : ""}</span>
        </div>
        <div className="hk-kpi" role="listitem">
          <span className="hk-kpi-l">Ocupación</span>
          <span className="hk-kpi-v ruby-num">{occupancy} %</span>
          <span className="hk-bar is-green"><i style={{ width: `${occupancy}%` }} /></span>
          <span className="hk-kpi-d">{isToday ? (freeMin > 0 ? `${freeLabel} libres lo que queda de día` : "Sin huecos libres") : `${barbers.filter((b) => b.schedules.length).length} trabajando`}</span>
        </div>
      </div>

      <div className={`hk-duo ${isBarber ? "is-solo" : ""}`}>
        {/* Cada profesional, ahora */}
        {barbers.length > 0 && (
          <section className="hk-chairs" aria-label="Equipo ahora">
            <h2 className="hk-h2 hk-mobile-only">En la silla</h2>
            <div className="hk-chairs-row">
              {chairs.map(({ b, inChair, next, works, progress, left }) =>
                inChair ? (
                  <article key={b.id} className="hk-chair is-busy" style={{ ["--c" as string]: operationalColor(b.color) } as React.CSSProperties}>
                    <span className="hk-chair-k">{b.name.split(" ")[0]} · quedan {left} min</span>
                    <Link href={`/dashboard/bookings/${inChair.id}`} className="hk-chair-name">{inChair.client.name}{inChair.client.vip ? " ★" : ""}</Link>
                    <span className="hk-chair-meta">{inChair.service.name} · hasta las {fmtTime(inChair.endAt)}</span>
                    <span className="hk-progress"><i style={{ width: `${progress}%` }} /></span>
                    <QuickStatus bookingId={inChair.id} clientName={inChair.client.name.split(" ")[0]} status={inChair.status} size="lg" doneLabel="Terminada" />
                    <DelayButton barberId={b.id} />
                  </article>
                ) : (
                  <article key={b.id} className="hk-chair is-free">
                    <span className="hk-chair-k">{b.name.split(" ")[0]} · {works ? "libre" : "no trabaja hoy"}</span>
                    {next ? (
                      <>
                        <Link href={`/dashboard/bookings/${next.id}`} className="hk-chair-name is-next">Siguiente: {fmtTime(next.startAt)}</Link>
                        <span className="hk-chair-meta">{next.client.name} · {next.service.name}{next.fromWaitlist ? ` · recuperada por ${botName}` : ""}</span>
                      </>
                    ) : (
                      <span className="hk-chair-meta">{works ? "Nada más por hoy." : "—"}</span>
                    )}
                  </article>
                )
              )}
            </div>
          </section>
        )}
          {/* Bandeja de Ruby */}
          {!isBarber && (
            <section className="hk-card hk-inbox" aria-label={`Bandeja de ${botName}`}>
              <div className="hk-card-head">
                <h2 className="hk-h2">Bandeja de {botName}</h2>
                <Link href="/dashboard/whatsapp" className="hk-link">Todo <Icon name="chevronR" size={14} /></Link>
              </div>
              {conversations.length === 0 ? (
                <EmptyState compact image={null} icon="chat" title="Sin conversaciones">Cuando un cliente escriba, aparecerá aquí.</EmptyState>
              ) : (
                conversations.map((c) => {
                  const name = c.client?.name || c.phone;
                  const last = c.messages[0];
                  const needs = c.botPaused && c.unread > 0;
                  return (
                    <Link key={c.id} href={`/dashboard/whatsapp/${c.id}`} className={`hk-msg ${needs ? "is-needs" : ""}`}>
                      <span className="hk-msg-av" aria-hidden="true">{c.client?.name ? name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() : c.phone.slice(-2)}</span>
                      <span className="hk-msg-main">
                        <span className="hk-msg-name">{name}{c.unread > 0 && <span className="hk-msg-n">{c.unread}</span>}</span>
                        <span className="hk-msg-prev">{needs ? "Te necesita · " : last?.direction === "out" ? `${botName}: ` : ""}{(last?.body || "").replace(/\*/g, "").slice(0, 70)}</span>
                      </span>
                      <span className="hk-msg-t">{fmtTime(c.lastMessageAt)}</span>
                    </Link>
                  );
                })
              )}
            </section>
          )}
      </div>

      {/* Agenda del día en barras (PC) */}
      <section className="hk-card hk-gantt hk-desktop-only" aria-label="Agenda del día">
        <div className="hk-card-head">
          <h2 className="hk-h2">Agenda {isToday ? "de hoy" : "del día"}</h2>
          <Link href={`/dashboard/calendar?view=day&date=${selectedYmd}`} className="hk-link">Abrir agenda <Icon name="chevronR" size={14} /></Link>
        </div>
        <div className="hk-g-hours" style={{ ["--hk-n" as string]: hours.length } as React.CSSProperties}>
          <span />
          <div>{hours.map((h) => <span key={h}>{h}</span>)}</div>
        </div>
        {barbers.map((b) => (
          <div key={b.id} className="hk-g-row">
            <span className="hk-g-name"><i style={{ background: operationalColor(b.color) }} />{b.name.split(" ")[0]}</span>
            <div className="hk-g-track" style={{ ["--hk-n" as string]: hours.length } as React.CSSProperties}>
              {b.schedules.length === 0 && <span className="hk-g-off">No trabaja</span>}
              {showNow && <i className="hk-g-now" style={{ left: pct(nowMin) }} aria-hidden="true" />}
              {todays.filter((k) => k.barberId === b.id).map((k) => {
                const s = minOf(k.startAt);
                const e = minOf(k.endAt) || 24 * 60;
                const past = k.status === "completed" || k.status === "no_show" || (isToday && k.endAt <= now);
                return (
                  <Link
                    key={k.id}
                    href={`/dashboard/bookings/${k.id}`}
                    className={`hk-g-bar ${past ? "is-past" : ""} ${k.status === "pending" ? "is-pending" : ""} ${k.fromWaitlist ? "is-rec" : ""} ${k.status === "no_show" ? "is-no" : ""}`}
                    style={{ left: pct(s), width: `calc(${pct(e)} - ${pct(s)})`, ["--c" as string]: operationalColor(b.color) } as React.CSSProperties}
                    title={`${fmtTime(k.startAt)}–${fmtTime(k.endAt)} · ${k.client.name} · ${k.service.name}`}
                  >
                    <span>{k.client.name.split(" ")[0]}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        <div className="hk-g-legend"><span><i className="l-done" />Hecha</span><span><i className="l-next" />Por venir</span><span><i className="l-pend" />Sin confirmar</span><span><i className="l-rec" />Recuperada por {botName}</span><span><i className="l-now" />Ahora</span></div>
      </section>

      {/* Lo siguiente (móvil, y en PC para el barbero) */}
      <section className={`hk-card hk-next ${isBarber ? "" : "hk-mobile-only"}`} aria-label="Lo siguiente">
        <div className="hk-card-head">
          <h2 className="hk-h2">Lo siguiente</h2>
          <Link href={`/dashboard/calendar?view=day&date=${selectedYmd}`} className="hk-link">Agenda <Icon name="chevronR" size={14} /></Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="hk-empty">{isToday ? "Nada más por hoy." : "Sin citas ese día."}</p>
        ) : (
          upcoming.map((k) => (
            <Link key={k.id} href={`/dashboard/bookings/${k.id}`} className="hoy-row hk-row">
              <span className="hoy-row-time ruby-num">{fmtTime(k.startAt)}</span>
              <span className="hoy-row-bar" style={{ background: operationalColor(k.barber.color) }} />
              <span className="hoy-row-main">
                <span className="hoy-row-name">{k.client.name}{k.client.vip ? " ★" : ""}</span>
                <span className="hoy-row-meta">{k.service.name} · {k.barber.name.split(" ")[0]}</span>
              </span>
              <span className="hoy-row-right">{k.fromWaitlist ? <Badge color="gold" size="sm">Recuperada</Badge> : <Badge status={k.status as BookingStatus} size="sm" />}</span>
            </Link>
          ))
        )}
      </section>

      {steps.length > 0 && <Onboarding steps={steps} botName={botName} />}
    </div>
  );
}
