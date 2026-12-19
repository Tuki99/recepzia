// Agenda: día (columnas por profesional) / semana / quincena / mes.
// Server component puro, toda la navegación por Links. Clic en un día del
// mes o la semana → vista Día de esa fecha.
import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { verticalOf } from "@/lib/vertical";
import { Icon, EmptyState } from "@/components/ui";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, mondayOfYmd, monthGridYmd, hourInTz } from "@/lib/dates";
import { WEEKDAYS_ABBR, WEEKDAYS, eur, type Role } from "@/lib/constants";
import { operationalColor } from "@/lib/brand";
import { tenantPerms } from "@/lib/rbac";
import DayView, { type DayColumn } from "@/components/calendar/DayView";

const VIEWS = [
  { key: "day", label: "Día" },
  { key: "week", label: "Semana" },
  { key: "fortnight", label: "Quincena" },
  { key: "month", label: "Mes" },
] as const;
type ViewKey = (typeof VIEWS)[number]["key"];

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; barber?: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const isBarber = role === "barber";
  // Igual que en la vista Día: solo se limita a su agenda si no puede ver las de todos.
  const ownOnlyRange = isBarber && !tenantPerms(tenant, role).seesAllCalendars;
  const barberFilter = ownOnlyRange ? { barberId: session.barberId || "__sin_vincular__" } : {};
  const tz = tenant.timezone;
  const sp = await searchParams;

  const view: ViewKey = (VIEWS.some((v) => v.key === sp.view) ? sp.view : "day") as ViewKey;
  const todayYmd = ymdInTz(new Date(), tz);
  const anchor = parseYmd(sp.date) ?? todayYmd;
  const href = (v: ViewKey, d: string) => `/dashboard/calendar?view=${v}&date=${d}`;

  if (view === "day") {
    return <DayPage anchor={anchor} todayYmd={todayYmd} href={href} barberSel={sp.barber} />;
  }

  // Rango de días visibles según la vista
  let days: string[] = [];
  let title = "";
  if (view === "month") {
    const g = monthGridYmd(anchor);
    let d = g.gridStart;
    while (d <= g.gridEnd) { days.push(d); d = addDaysYmd(d, 1); }
    title = `${MONTHS[Number(anchor.slice(5, 7)) - 1]} ${anchor.slice(0, 4)}`;
  } else {
    const from = mondayOfYmd(anchor);
    const len = view === "week" ? 7 : 14;
    days = Array.from({ length: len }, (_, i) => addDaysYmd(from, i));
    const last = days[days.length - 1];
    title = `${Number(from.slice(8, 10))} ${MONTHS[Number(from.slice(5, 7)) - 1].slice(0, 3).toLowerCase()} — ${Number(last.slice(8, 10))} ${MONTHS[Number(last.slice(5, 7)) - 1].slice(0, 3).toLowerCase()} ${last.slice(0, 4)}`;
  }
  const anchorMonth = anchor.slice(0, 7);

  // Una sola query del rango completo + bucket por día/barbero (TZ del tenant)
  const { start } = dayBoundsTz(days[0], tz);
  const { end } = dayBoundsTz(days[days.length - 1], tz);
  const [bookings, barbers] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, status: { not: "cancelled" }, ...barberFilter },
      select: { startAt: true, barberId: true },
    }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const barberById = new Map(barbers.map((b) => [b.id, b]));
  const byDay = new Map<string, Map<string, number>>();
  for (const b of bookings) {
    const ymd = ymdInTz(b.startAt, tz);
    const inner = byDay.get(ymd) ?? new Map<string, number>();
    inner.set(b.barberId, (inner.get(b.barberId) ?? 0) + 1);
    byDay.set(ymd, inner);
  }

  // Navegación: ancla anterior/siguiente según vista
  const prevDate = view === "month"
    ? addDaysYmd(anchor.slice(0, 7) + "-01", -1).slice(0, 7) + "-01"
    : addDaysYmd(anchor, view === "week" ? -7 : -14);
  const nextDate = view === "month"
    ? addDaysYmd(anchor.slice(0, 7) + "-28", 5).slice(0, 7) + "-01"
    : addDaysYmd(anchor, view === "week" ? 7 : 14);

  const weekLabels = [1, 2, 3, 4, 5, 6, 0].map((d) => WEEKDAYS_ABBR[d]);
  // Mapa de ocupación: cada día respecto al más cargado del periodo visible.
  const dayTotal = (ymd: string) => [...(byDay.get(ymd)?.values() ?? [])].reduce((a, b) => a + b, 0);
  const maxTotal = Math.max(1, ...days.map(dayTotal));

  return (
    <div className="ruby-screen">
      <div className="ag-head">
        <div className="ag-row">
          <div>
            <h1 className="ruby-page-title ag-title" style={{ textTransform: "capitalize" }}>{title}</h1>
            <p className="ag-sub">{bookings.length} {bookings.length === 1 ? "cita" : "citas"} · pulsa un día para abrir su agenda</p>
          </div>
          <div className="ag-nav">
            <div className="ag-seg" role="group" aria-label="Vista">
              {VIEWS.filter((v) => v.key !== "fortnight" || view === "fortnight").map((v) => (
                <Link key={v.key} href={href(v.key, anchor)} className={view === v.key ? "is-on" : ""} aria-current={view === v.key ? "page" : undefined}>
                  {v.label}
                </Link>
              ))}
            </div>
            <Link href={href(view, prevDate)} className="ruby-btn ruby-btn-secondary" aria-label="Anterior"><Icon name="chevronL" size={16} /></Link>
            <Link href={href(view, todayYmd)} className="ruby-btn ruby-btn-secondary">Hoy</Link>
            <Link href={href(view, nextDate)} className="ruby-btn ruby-btn-secondary" aria-label="Siguiente"><Icon name="chevronR" size={16} /></Link>
          </div>
        </div>
      </div>

      <section className="ruby-card ruby-cal">

        <div className="ruby-cal-week">
          {weekLabels.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>

        <div className={`ruby-cal-grid ${view !== "month" ? "is-wide" : ""}`}>
          {days.map((ymd) => {
            const counts = byDay.get(ymd);
            const total = counts ? [...counts.values()].reduce((a, b) => a + b, 0) : 0;
            const pills = counts
              ? [...counts.entries()]
                  .map(([id, n]) => ({ barber: barberById.get(id), n }))
                  .filter((p) => p.barber)
                  .sort((a, b) => b.n - a.n)
              : [];
            const isOut = view === "month" && ymd.slice(0, 7) !== anchorMonth;
            const isTodayD = ymd === todayYmd;
            return (
              <Link
                key={ymd}
                href={href("day", ymd)}
                className={`ruby-cal-cell ${isOut ? "is-out" : ""} ${isTodayD ? "is-today" : ""}`}
                style={{ ["--occ" as string]: total / maxTotal } as React.CSSProperties}
                aria-label={`${Number(ymd.slice(8, 10))}: ${total} ${total === 1 ? "cita" : "citas"}`}
              >
                <div className="ruby-cal-cell-top">
                  <span className="ruby-cal-daynum">{Number(ymd.slice(8, 10))}</span>
                  {total > 0 && <span className="ruby-cal-count">{total}</span>}
                </div>
                <div className="ruby-cal-pills">
                  {pills.slice(0, 3).map((p) => (
                    <span key={p.barber!.id} className="ruby-cal-pill">
                      <span className="ruby-cal-pill-dot" style={{ background: operationalColor(p.barber!.color) }} />
                      {p.barber!.name.split(" ")[0]} <b>{p.n}</b>
                    </span>
                  ))}
                  {pills.length > 3 && <span className="ruby-cal-more">+{pills.length - 3}</span>}
                </div>
                {total > 0 && <span className="ruby-cal-occ" aria-hidden="true"><span /></span>}
              </Link>
            );
          })}
        </div>

        {bookings.length === 0 && (
          <EmptyState compact image={null} icon="calendar" title="Sin citas en este periodo">
            Cuando {botName} agende por WhatsApp, las verás aquí por día y por {verticalOf(tenant).staffSingular.toLowerCase()}.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

/** Vista Día: columnas por profesional con citas, huecos libres y ofertas de Ruby. */
async function DayPage({ anchor, todayYmd, href, barberSel }: { anchor: string; todayYmd: string; href: (v: ViewKey, d: string) => string; barberSel?: string }) {
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const isBarber = role === "barber";
  const ownOnly = isBarber && !perms.seesAllCalendars;
  const tz = tenant.timezone;
  const { start, end } = dayBoundsTz(anchor, tz);
  const dow = new Date(anchor + "T12:00:00Z").getUTCDay();

  const weekMonday = mondayOfYmd(anchor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysYmd(weekMonday, i));
  const [barbers, bookings, exceptions, offers, weekBookings] = await Promise.all([
    db.barber.findMany({
      where: { active: true, ...(ownOnly ? { id: session.barberId || "__sin_vincular__" } : {}) },
      orderBy: { sortOrder: "asc" },
      include: { schedules: { where: { weekday: dow } } },
    }),
    db.booking.findMany({
      where: { startAt: { gte: start, lt: end }, status: { not: "cancelled" }, ...(ownOnly ? { barberId: session.barberId || "__sin_vincular__" } : {}) },
      include: { client: { select: { id: true, name: true, vip: true } }, service: { select: { name: true } } },
      orderBy: { startAt: "asc" },
    }),
    db.scheduleException.findMany({ where: { date: { gte: start, lt: end }, type: "off" } }),
    isBarber
      ? Promise.resolve([])
      : db.waitlist.findMany({
          where: { status: "offered", offeredBookingSlot: { gte: start, lt: end } },
          include: { client: { select: { name: true } } },
        }),
    db.booking.findMany({
      where: {
        startAt: { gte: dayBoundsTz(weekDays[0], tz).start, lt: dayBoundsTz(weekDays[6], tz).end },
        status: { not: "cancelled" },
        ...(ownOnly ? { barberId: session.barberId || "__sin_vincular__" } : {}),
      },
      select: { startAt: true },
    }),
  ]);
  const perDay = new Map<string, number>();
  for (const w of weekBookings) { const k = ymdInTz(w.startAt, tz); perDay.set(k, (perDay.get(k) ?? 0) + 1); }

  const minOf = (d: Date) => Math.round(hourInTz(d, tz) * 60);
  const columns: DayColumn[] = barbers.map((b) => {
    let work: [number, number][] = b.schedules.map((s) => [s.startMin, s.endMin] as [number, number]);
    let offNote: string | undefined;
    for (const ex of exceptions.filter((x) => x.barberId === b.id || x.barberId === null)) {
      if (ex.startMin == null || ex.endMin == null) { work = []; offNote = ex.note || "Libra"; continue; }
      // Restar el tramo libre de los tramos de trabajo
      work = work.flatMap(([ws, we]) => {
        if (ex.endMin! <= ws || ex.startMin! >= we) return [[ws, we] as [number, number]];
        const parts: [number, number][] = [];
        if (ex.startMin! > ws) parts.push([ws, ex.startMin!]);
        if (ex.endMin! < we) parts.push([ex.endMin!, we]);
        return parts;
      });
    }
    if (!offNote && work.length === 0) offNote = "No trabaja";
    return {
      barber: { id: b.id, name: b.name, color: b.color },
      work,
      offNote,
      events: bookings
        .filter((k) => k.barberId === b.id)
        .map((k) => ({
          id: k.id, clientId: k.client.id, clientName: k.client.name, vip: k.client.vip, service: k.service.name,
          startMin: minOf(k.startAt), endMin: minOf(k.endAt) || 24 * 60, status: k.status, fromWaitlist: k.fromWaitlist, priceCents: k.priceCents,
        })),
      offers: offers
        .filter((o) => o.offeredBarberId === b.id && o.offeredBookingSlot)
        .map((o) => ({ startMin: minOf(o.offeredBookingSlot!), clientName: o.client.name })),
    };
  });

  // Rango visible: del primer al último tramo de trabajo o cita (9-21 si no hay nada)
  const allMins = columns.flatMap((c) => [...c.work.flat(), ...c.events.flatMap((e) => [e.startMin, e.endMin])]);
  const startMin = allMins.length ? Math.floor(Math.min(...allMins) / 60) * 60 : 9 * 60;
  const endMin = allMins.length ? Math.ceil(Math.max(...allMins) / 60) * 60 : 21 * 60;

  const nowMin = anchor === todayYmd ? minOf(new Date()) : anchor < todayYmd ? -1 : null;
  const d = new Date(anchor + "T12:00:00Z");
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const title = `${WEEKDAYS[dow]} ${d.getUTCDate()} de ${months[d.getUTCMonth()]}`;
  const total = bookings.length;
  const recovered = bookings.filter((b) => b.fromWaitlist).length;
  const seesMoney = !isBarber || tenant.barberSeesRevenue;

  // Resumen del día: tiempo de trabajo, ocupado y libre (con el horario real, ya sin libranzas)
  const scope = barberSel && columns.some((c) => c.barber.id === barberSel) ? columns.filter((c) => c.barber.id === barberSel) : columns;
  const workMin = scope.reduce((s, c) => s + c.work.reduce((x, [a, b]) => x + (b - a), 0), 0);
  const busyEvents = scope.flatMap((c) => c.events).filter((e) => e.status !== "no_show");
  const bookedMin = busyEvents.reduce((s, e) => s + (e.endMin - e.startMin), 0);
  const freeMin = Math.max(0, workMin - bookedMin);
  const occupancy = workMin > 0 ? Math.min(100, Math.round((bookedMin / workMin) * 100)) : 0;
  const pendingN = busyEvents.filter((e) => e.status === "pending").length;
  const plannedCents = busyEvents.reduce((s, e) => s + e.priceCents, 0);
  const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`);

  const shown = barberSel && columns.some((c) => c.barber.id === barberSel) ? columns.filter((c) => c.barber.id === barberSel) : columns;
  const closed = columns.length > 0 && columns.every((c) => c.offNote) && total === 0;
  const dayHref = (d: string) => `/dashboard/calendar?view=day&date=${d}${barberSel ? `&barber=${barberSel}` : ""}`;

  return (
    <div className="ruby-screen">
      <div className="ag-head">
        <div className="ag-row">
          <div>
            <h1 className="ruby-page-title ag-title">{title.charAt(0).toUpperCase() + title.slice(1)}</h1>
            <p className="ag-sub">{total === 0 ? (closed ? "Cerrado" : "Sin citas este día") : `${total} ${total === 1 ? "cita" : "citas"}${recovered ? ` · ${recovered} ${recovered === 1 ? "recuperada" : "recuperadas"} por ${botName}` : ""}`}</p>
          </div>
          <div className="ag-nav">
            <div className="ag-seg" role="group" aria-label="Vista">
              <Link href={href("day", anchor)} className="is-on" aria-current="page">Día</Link>
              <Link href={href("week", anchor)}>Semana</Link>
              <Link href={href("month", anchor)}>Mes</Link>
            </div>
            <Link href={dayHref(addDaysYmd(anchor, -7))} className="ruby-btn ruby-btn-secondary" aria-label="Semana anterior"><Icon name="chevronL" size={16} /></Link>
            {anchor !== todayYmd && <Link href={dayHref(todayYmd)} className="ruby-btn ruby-btn-secondary">Hoy</Link>}
            <Link href={dayHref(addDaysYmd(anchor, 7))} className="ruby-btn ruby-btn-secondary" aria-label="Semana siguiente"><Icon name="chevronR" size={16} /></Link>
          </div>
        </div>
        <nav className="ag-week" aria-label="Días de la semana">
          {weekDays.map((d) => {
            const dd = new Date(d + "T12:00:00Z");
            const n = perDay.get(d) ?? 0;
            return (
              <Link key={d} href={dayHref(d)} className={`ag-day ${d === anchor ? "is-on" : ""} ${d === todayYmd ? "is-today" : ""}`} aria-current={d === anchor ? "date" : undefined} aria-label={`${WEEKDAYS[dd.getUTCDay()]} ${dd.getUTCDate()}: ${n} ${n === 1 ? "cita" : "citas"}`}>
                <span className="ag-day-t">{WEEKDAYS_ABBR[dd.getUTCDay()]}</span>
                <span className="ag-day-n">{dd.getUTCDate()}</span>
                <span className="ag-day-dots">{Array.from({ length: Math.min(3, Math.ceil(n / 8)) }, (_, i) => <i key={i} />)}</span>
              </Link>
            );
          })}
        </nav>
        {!closed && columns.length > 0 && (
          <div className="hk-kpis ag-kpis" role="list" aria-label="Resumen del día">
            <div className="hk-kpi" role="listitem">
              <span className="hk-kpi-l">Citas</span>
              <span className="hk-kpi-v ruby-num">{busyEvents.length}</span>
              <span className={`hk-kpi-d ${pendingN ? "is-down" : ""}`}>{pendingN ? `${pendingN} sin confirmar` : "todas confirmadas"}</span>
            </div>
            <div className="hk-kpi" role="listitem">
              <span className="hk-kpi-l">Ocupación</span>
              <span className="hk-kpi-v ruby-num">{occupancy} %</span>
              <span className="hk-bar is-green"><i style={{ width: `${occupancy}%` }} /></span>
            </div>
            <div className="hk-kpi" role="listitem">
              <span className="hk-kpi-l">Tiempo libre</span>
              <span className="hk-kpi-v ruby-num">{fmtMin(freeMin)}</span>
              <span className="hk-kpi-d">{scope.length > 1 ? `sumando a ${scope.length} profesionales` : perms.canCreateBookings ? "toca un hueco para dar cita" : "sin citas en el horario"}</span>
            </div>
            {seesMoney && (
              <div className="hk-kpi" role="listitem">
                <span className="hk-kpi-l">Previsto</span>
                <span className="hk-kpi-v ruby-num">{eur(plannedCents)} €</span>
                <span className="hk-kpi-d">{recovered ? `${recovered} ${recovered === 1 ? "recuperada" : "recuperadas"} por ${botName}` : "según los servicios"}</span>
              </div>
            )}
          </div>
        )}
        {columns.length > 1 && (
          <nav className="ag-chips" aria-label="Filtrar por profesional">
            <Link href={`/dashboard/calendar?view=day&date=${anchor}`} className={`ag-chip ${!barberSel ? "is-on" : ""}`}>Todos<span className="ag-chip-n">{total}</span></Link>
            {columns.map((c) => (
              <Link key={c.barber.id} href={`/dashboard/calendar?view=day&date=${anchor}&barber=${c.barber.id}`} className={`ag-chip ${barberSel === c.barber.id ? "is-on" : ""}`}>
                <i style={{ background: operationalColor(c.barber.color) }} />{c.barber.name.split(" ")[0]}
                <span className="ag-chip-n">{c.offNote ? "libra" : c.events.filter((e) => e.status !== "no_show").length}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>

      <section className="ruby-card ruby-day-card">
        {columns.length === 0 ? (
          <EmptyState compact image={null} icon="team" title="Sin profesionales activos">
            Da de alta a tu equipo en Equipo → {verticalOf(tenant).staffPlural} para ver su agenda.
          </EmptyState>
        ) : closed ? (
          <div className="ag-closed">
            <span className="ag-closed-t">Cerrado</span>
            <span className="ag-closed-s">Nadie trabaja este día. Elige otro en la tira de arriba.</span>
          </div>
        ) : (
          <DayView ymd={anchor} startMin={startMin} endMin={endMin} nowMin={nowMin} columns={shown} canCreate={perms.canCreateBookings} seesMoney={seesMoney} botName={botName} />
        )}
        <div className="ruby-day-legend">
          <span><i className="is-confirmed" /> Confirmada</span>
          <span><i className="is-pending" /> Sin confirmar</span>
          <span><i className="is-recovered" /> Recuperada por {botName}</span>
          <span><i className="is-free" /> Libre: toca para dar cita</span>
          <span><i className="is-off" /> Fuera de horario</span>
        </div>
      </section>
    </div>
  );
}
