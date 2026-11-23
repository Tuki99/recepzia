import { requireTenantContext } from "@/lib/ctx";
import QuickStatus from "@/components/bookings/QuickStatus";
import DelayButton from "@/components/bookings/DelayButton";
import Onboarding from "@/components/dashboard/Onboarding";
import { onboardingSteps } from "@/lib/onboarding";
import { verticalOf } from "@/lib/vertical";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd } from "@/lib/dates";
import { loyaltyConfig, nextVisitIsReward, stamps } from "@/lib/loyalty";
import { operationalColor } from "@/lib/brand";
import { Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import { fmtTime, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";
import Link from "next/link";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/**
 * Hoy (v4): lo que pasa en la silla ahora, lo siguiente y el resto del día.
 * Una sola columna en el móvil (las acciones grandes arriba); en el PC, una
 * columna lateral con las cifras del día, Ruby y el equipo.
 */
export default async function HoyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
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
  const { start: todayStart } = dayBoundsTz(todayYmd, tz);
  const selDate = new Date(selectedYmd + "T12:00:00Z");
  const dateLabel = `${WEEKDAYS_ABBR[selDate.getUTCDay()]} ${selDate.getUTCDate()} de ${MONTHS[selDate.getUTCMonth()]}`;

  const barberFilter = isBarber ? { barberId: session.barberId || "__sin_vincular__" } : {};
  const monthStart = dayBoundsTz(todayYmd.slice(0, 8) + "01", tz).start;

  const [todays, barbers, recoveredMonth, waitingCount, humanWaiting, rubyChats, rubyBooked, rubyRecovered] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, ...barberFilter },
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: "asc" },
    }),
    db.barber.findMany({
      where: isBarber ? { active: true, id: session.barberId || "__sin_vincular__" } : { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    db.booking.aggregate({
      _count: true,
      _sum: { priceCents: true },
      where: { fromWaitlist: true, status: { not: "cancelled" }, startAt: { gte: monthStart }, ...barberFilter },
    }),
    isBarber ? Promise.resolve(0) : db.waitlist.count({ where: { status: { in: ["waiting", "offered"] } } }),
    isBarber ? Promise.resolve(0) : db.waConversation.count({ where: { botPaused: true, unread: { gt: 0 } } }),
    isBarber ? Promise.resolve(0) : db.waConversation.count({ where: { messages: { some: { direction: "in", createdAt: { gte: todayStart } } } } }),
    isBarber ? Promise.resolve(0) : db.booking.count({ where: { source: "whatsapp", fromWaitlist: false, createdAt: { gte: todayStart } } }),
    isBarber
      ? Promise.resolve({ _count: 0, _sum: { priceCents: 0 } })
      : db.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { fromWaitlist: true, status: { not: "cancelled" }, createdAt: { gte: todayStart } } }),
  ]);

  const loyalty = loyaltyConfig(tenant);
  // Primeros pasos: solo el dueño (o admin), solo en el día de hoy.
  const steps = !isBarber && isToday ? await onboardingSteps(db, tenant, verticalOf(tenant).staffPlural.toLowerCase()) : [];
  const active = todays.filter((b) => b.status !== "cancelled");
  const open = (s: string) => s === "pending" || s === "confirmed";
  const pendingCount = active.filter((b) => b.status === "pending").length;
  const done = active.filter((b) => b.status === "completed");
  const doneCents = done.reduce((s, b) => s + b.priceCents, 0);
  const plannedCents = active.filter((b) => b.status !== "no_show").reduce((s, b) => s + b.priceCents, 0);

  // En la silla: la cita abierta que está ocurriendo ahora. Siguiente: la
  // primera abierta que aún no ha empezado.
  const inChairAll = isToday ? active.filter((b) => open(b.status) && b.startAt <= now && b.endAt > now) : [];
  const inChair = inChairAll[0];
  const alsoInChair = inChairAll.slice(1);
  const nextUp = isToday ? active.find((b) => open(b.status) && b.startAt > now) : undefined;
  const rest = active.filter((b) => !inChairAll.some((x) => x.id === b.id) && b.id !== nextUp?.id && (!isToday || b.endAt > now || !open(b.status)));
  const restUpcoming = isToday ? rest.filter((b) => b.startAt > now) : rest;
  const restPast = isToday ? rest.filter((b) => b.startAt <= now) : [];

  const minsLeft = inChair ? Math.max(1, Math.round((inChair.endAt.getTime() - now.getTime()) / 60000)) : 0;
  const minsTo = nextUp ? Math.round((nextUp.startAt.getTime() - now.getTime()) / 60000) : 0;
  const visitLine = (b: (typeof todays)[number]) => {
    const parts = [b.service.name];
    if (seesMoney) parts.push(`${eur(b.priceCents)} €`);
    if (loyalty.enabled) {
      parts.push(nextVisitIsReward(b.client.visits, loyalty.target) ? `🎁 ${loyalty.reward || "premio"}` : `${stamps(b.client.visits, loyalty.target) + 1}.º sello de ${loyalty.target}`);
    } else {
      parts.push(b.client.visits > 0 ? `${b.client.visits + 1}.ª visita` : "primera visita");
    }
    return parts.join(" · ");
  };

  const summary = active.length === 0
    ? (isToday ? "Sin citas hoy." : "Sin citas ese día.")
    : `${active.length} ${active.length === 1 ? "cita" : "citas"}${pendingCount ? ` · ${pendingCount} sin confirmar` : ""}${seesMoney ? ` · ${eur(plannedCents)} € previstos` : ""}`;

  const Row = ({ b, faded = false }: { b: (typeof todays)[number]; faded?: boolean }) => (
    <div className={`hoy-row ${faded ? "is-faded" : ""}`}>
      <span className="hoy-row-time ruby-num">{fmtTime(b.startAt)}</span>
      <span className="hoy-row-bar" style={{ background: operationalColor(b.barber.color) }} />
      <Link href={`/dashboard/bookings/${b.id}`} className="hoy-row-main">
        <span className="hoy-row-name">{b.client.name}{b.client.vip ? " ★" : ""}</span>
        <span className="hoy-row-meta">{b.service.name} · {b.barber.name.split(" ")[0]}{b.source === "whatsapp" ? " · por Ruby" : ""}</span>
      </Link>
      <span className="hoy-row-right">
        {b.fromWaitlist ? <Badge color="gold" size="sm">Recuperada</Badge> : <Badge status={b.status as BookingStatus} size="sm" />}
        {isToday && open(b.status) && b.startAt <= now && (
          <QuickStatus bookingId={b.id} clientName={b.client.name.split(" ")[0]} status={b.status} />
        )}
      </span>
    </div>
  );

  return (
    <div className="ruby-screen hoy">
      <div className="hoy-head">
        <div>
          <p className="hoy-date">{dateLabel} · {tenant.name}</p>
          <h1 className={`ruby-page-title ${isToday ? "is-today" : ""}`}>{isToday ? (isBarber ? "Mi día" : "Hoy") : `Agenda del ${dateLabel}`}</h1>
          <p className="hoy-summary">{summary}</p>
        </div>
        <div className="hoy-daynav">
          <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, -1)}`} className="ruby-btn ruby-btn-secondary" aria-label="Día anterior"><Icon name="chevronL" size={16} /></Link>
          {!isToday && <Link href="/dashboard" className="ruby-btn ruby-btn-secondary">Hoy</Link>}
          <Link href={`/dashboard?date=${addDaysYmd(selectedYmd, 1)}`} className="ruby-btn ruby-btn-secondary" aria-label="Día siguiente"><Icon name="chevronR" size={16} /></Link>
        </div>
      </div>

      {humanWaiting > 0 && (
        <Link href="/dashboard/whatsapp" className="hoy-alert">
          <Icon name="chat" size={18} />
          <span><strong>{humanWaiting} {humanWaiting === 1 ? "chat espera" : "chats esperan"} respuesta tuya.</strong> Ruby está en pausa en {humanWaiting === 1 ? "esa conversación" : "esas conversaciones"}.</span>
          <Icon name="chevronR" size={16} />
        </Link>
      )}

      <div className="hoy-grid">
        <div className="hoy-main">
          {isToday && inChair && (
            <section className="hoy-now" aria-label="En la silla">
              <div className="hoy-now-top">
                <span className="hoy-k">En la silla · {fmtTime(inChair.startAt)}–{fmtTime(inChair.endAt)}</span>
                <span className="hoy-now-left">quedan {minsLeft} min</span>
              </div>
              <Link href={`/dashboard/bookings/${inChair.id}`} className="hoy-now-name">{inChair.client.name}{inChair.client.vip ? " ★" : ""}</Link>
              <span className="hoy-now-meta">{visitLine(inChair)} · con {inChair.barber.name.split(" ")[0]}</span>
              <QuickStatus bookingId={inChair.id} clientName={inChair.client.name.split(" ")[0]} status={inChair.status} size="lg" doneLabel="Terminada" />
              <DelayButton barberId={inChair.barberId} />
            </section>
          )}

          {alsoInChair.length > 0 && (
            <section className="hoy-also" aria-label="También atendiendo">
              <span className="hoy-k">También en la silla</span>
              {alsoInChair.map((b) => (
                <Link key={b.id} href={`/dashboard/bookings/${b.id}`} className="hoy-also-row">
                  <span className="hoy-row-bar" style={{ background: operationalColor(b.barber.color) }} />
                  <span className="hoy-row-main">
                    <span className="hoy-row-name">{b.barber.name.split(" ")[0]} · {b.client.name}</span>
                    <span className="hoy-row-meta">{b.service.name} · hasta las {fmtTime(b.endAt)}</span>
                  </span>
                  <Icon name="chevronR" size={16} />
                </Link>
              ))}
            </section>
          )}

          {isToday && nextUp && (
            <section className={`hoy-next ${inChair ? "" : "is-first"}`} aria-label="Siguiente cita">
              <div className="hoy-now-top">
                <span className="hoy-k">{minsTo <= 60 ? `En ${Math.max(minsTo, 1)} min` : "Siguiente"} · {fmtTime(nextUp.startAt)}</span>
                <Badge status={nextUp.status as BookingStatus} size="sm" />
              </div>
              <Link href={`/dashboard/bookings/${nextUp.id}`} className="hoy-next-name">{nextUp.client.name}{nextUp.client.vip ? " ★" : ""}</Link>
              <span className="hoy-next-meta">{visitLine(nextUp)} · con {nextUp.barber.name.split(" ")[0]}</span>
              {minsTo <= 15 && <QuickStatus bookingId={nextUp.id} clientName={nextUp.client.name.split(" ")[0]} status={nextUp.status} size="lg" doneLabel="Ha venido" />}
              {!inChair && minsTo <= 30 && <DelayButton barberId={nextUp.barberId} variant="light" />}
            </section>
          )}

          {isToday && !inChair && !nextUp && (
            <section className="hoy-next is-first is-empty">
              <span className="hoy-k">Hoy</span>
              <span className="hoy-next-name">{active.length ? "No quedan más citas" : "Día sin citas"}</span>
              <span className="hoy-next-meta">{done.length ? `${done.length} ${done.length === 1 ? "servicio hecho" : "servicios hechos"}${seesMoney ? ` · ${eur(doneCents)} €` : ""}` : "Cuando entre una reserva, aparecerá aquí."}</span>
              <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-primary"><Icon name="plus" size={16} /> Nueva cita</Link>
            </section>
          )}

          {!isBarber && isToday && (
            <Link href="/dashboard/whatsapp" className="hoy-ruby">
              <Icon name="sparkle" size={18} />
              <span><strong>Ruby hoy:</strong> {rubyChats} {rubyChats === 1 ? "chat" : "chats"} · {rubyBooked} {rubyBooked === 1 ? "cita cerrada" : "citas cerradas"} · {rubyRecovered._count} {rubyRecovered._count === 1 ? "hueco recuperado" : "huecos recuperados"}{rubyRecovered._count > 0 && seesMoney ? <strong className="hoy-ruby-eur"> ({eur(rubyRecovered._sum.priceCents ?? 0)} €)</strong> : null}</span>
              <Icon name="chevronR" size={16} />
            </Link>
          )}

          {steps.length > 0 && <Onboarding steps={steps} />}

          <section className="hoy-list" aria-label={isToday ? "Resto del día" : "Citas del día"}>
            <div className="hoy-list-head">
              <h2 className="ruby-card-title">{isToday ? "Resto del día" : "Citas"}</h2>
              <Link href={`/dashboard/calendar?date=${selectedYmd}`} className="hoy-link">Ver en la agenda <Icon name="chevronR" size={14} /></Link>
            </div>
            {restUpcoming.length === 0 && restPast.length === 0 ? (
              <EmptyState compact title={isToday ? "Nada más por hoy" : "Sin citas"}>
                {isToday ? "Las próximas reservas aparecerán aquí." : "No hay reservas ese día."}
              </EmptyState>
            ) : (
              <div className="hoy-rows">
                {restUpcoming.map((b) => <Row key={b.id} b={b} />)}
                {restPast.length > 0 && <div className="hoy-rows-sep">Ya pasadas</div>}
                {restPast.map((b) => <Row key={b.id} b={b} faded />)}
              </div>
            )}
          </section>
        </div>

        <aside className="hoy-side">
          <div className="hoy-stats">
            <div className="hoy-stat"><span className="hoy-stat-v ruby-num">{active.length}</span><span className="hoy-stat-l">citas</span></div>
            <div className="hoy-stat"><span className="hoy-stat-v ruby-num">{pendingCount}</span><span className="hoy-stat-l">sin confirmar</span></div>
            {seesMoney ? (
              <div className="hoy-stat is-gold"><span className="hoy-stat-v ruby-num">{eur(recoveredMonth._sum.priceCents ?? 0)} €</span><span className="hoy-stat-l">recuperado este mes</span></div>
            ) : (
              <div className="hoy-stat is-gold"><span className="hoy-stat-v ruby-num">{recoveredMonth._count}</span><span className="hoy-stat-l">huecos recuperados</span></div>
            )}
          </div>

          {!isBarber && waitingCount > 0 && (
            <Link href="/dashboard/waitlist" className="hoy-wait">
              <span><strong>{waitingCount} en lista de espera.</strong> Ruby les ofrecerá el primer hueco que se libere.</span>
              <Icon name="chevronR" size={16} />
            </Link>
          )}

          {!isBarber && barbers.length > 1 && (
            <section className="hoy-team" aria-label="Equipo hoy">
              <h2 className="ruby-card-title">Equipo hoy</h2>
              {barbers.map((s) => {
                const mine = active.filter((b) => b.barberId === s.id);
                const left = mine.filter((b) => open(b.status) && b.startAt > now).length;
                return (
                  <div key={s.id} className="hoy-team-row">
                    <Avatar name={s.name} hue={s.hue} size={34} />
                    <span className="hoy-team-name">{s.name.split(" ")[0]}</span>
                    <span className="hoy-team-dot" style={{ background: operationalColor(s.color) }} />
                    <span className="hoy-team-n ruby-num">{mine.length} {mine.length === 1 ? "cita" : "citas"}{isToday && left ? ` · ${left} por venir` : ""}</span>
                  </div>
                );
              })}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
