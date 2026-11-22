// Agenda: día (columnas por profesional) / semana / quincena / mes.
// Server component puro, toda la navegación por Links. Clic en un día del
// mes o la semana → vista Día de esa fecha.
import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Icon, EmptyState } from "@/components/ui";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, mondayOfYmd, monthGridYmd, hourInTz } from "@/lib/dates";
import { WEEKDAYS_ABBR, WEEKDAYS, type Role } from "@/lib/constants";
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

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
  const role = session.role as Role;
  const isBarber = role === "barber";
  const barberFilter = isBarber ? { barberId: session.barberId || "__sin_vincular__" } : {};
  const tz = tenant.timezone;
  const sp = await searchParams;

  const view: ViewKey = (VIEWS.some((v) => v.key === sp.view) ? sp.view : "day") as ViewKey;
  const todayYmd = ymdInTz(new Date(), tz);
  const anchor = parseYmd(sp.date) ?? todayYmd;
  const href = (v: ViewKey, d: string) => `/dashboard/calendar?view=${v}&date=${d}`;

  if (view === "day") {
    return <DayPage anchor={anchor} todayYmd={todayYmd} href={href} />;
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
      <PageHead
        eyebrow="Agenda"
        title="Calendario"
        sub={isBarber ? "Tus citas de un vistazo" : "Todas las citas del local de un vistazo"}
      />

      <div className="ruby-filters">
        <div className="ruby-filter-group">
          <span className="ruby-filter-label">Vista</span>
          <div className="ruby-segmented ruby-segmented-sm">
            {VIEWS.map((v) => (
              <Link key={v.key} href={href(v.key, anchor)} className={view === v.key ? "is-active" : ""}>
                {v.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="ruby-filter-group ruby-filter-group-end">
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <Link href={href(view, prevDate)} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Anterior">◀</Link>
            <Link href={href(view, todayYmd)} className="ruby-btn ruby-btn-ghost ruby-btn-sm">Hoy</Link>
            <Link href={href(view, nextDate)} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Siguiente">▶</Link>
          </div>
        </div>
      </div>

      <section className="ruby-card ruby-cal">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title" style={{ textTransform: "capitalize" }}>{title}</h2>
            <p className="ruby-card-sub">Pulsa un día para abrir su agenda</p>
          </div>
        </div>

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
            Cuando Ruby agende por WhatsApp, las verás aquí por día y barbero.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

/** Vista Día: columnas por profesional con citas, huecos libres y ofertas de Ruby. */
async function DayPage({ anchor, todayYmd, href }: { anchor: string; todayYmd: string; href: (v: ViewKey, d: string) => string }) {
  const { session, db, tenant } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const isBarber = role === "barber";
  const ownOnly = isBarber && !perms.seesAllCalendars;
  const tz = tenant.timezone;
  const { start, end } = dayBoundsTz(anchor, tz);
  const dow = new Date(anchor + "T12:00:00Z").getUTCDay();

  const [barbers, bookings, exceptions, offers] = await Promise.all([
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
  ]);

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

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow={anchor === todayYmd ? "Agenda · hoy" : "Agenda"}
        title={title.charAt(0).toUpperCase() + title.slice(1)}
        sub={total === 0 ? "Sin citas este día" : `${total} ${total === 1 ? "cita" : "citas"}${recovered ? ` · ${recovered} ${recovered === 1 ? "recuperada" : "recuperadas"} por Ruby` : ""}`}
      />

      <div className="ruby-filters">
        <div className="ruby-filter-group">
          <div className="ruby-segmented ruby-segmented-sm">
            {VIEWS.map((v) => (
              <Link key={v.key} href={href(v.key, anchor)} className={v.key === "day" ? "is-active" : ""}>
                {v.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="ruby-filter-group ruby-filter-group-end">
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <Link href={href("day", addDaysYmd(anchor, -1))} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Día anterior">◀</Link>
            {anchor !== todayYmd && <Link href={href("day", todayYmd)} className="ruby-btn ruby-btn-ghost ruby-btn-sm">Hoy</Link>}
            <Link href={href("day", addDaysYmd(anchor, 1))} className="ruby-btn ruby-btn-ghost ruby-btn-sm" aria-label="Día siguiente">▶</Link>
          </div>
        </div>
      </div>

      <section className="ruby-card ruby-day-card">
        {columns.length === 0 ? (
          <EmptyState compact image={null} icon="team" title="Sin profesionales activos">
            Da de alta a tu equipo en Negocio → Barberos para ver su agenda.
          </EmptyState>
        ) : (
          <DayView ymd={anchor} startMin={startMin} endMin={endMin} nowMin={nowMin} columns={columns} canCreate={perms.canCreateBookings} seesMoney={seesMoney} />
        )}
        <div className="ruby-day-legend">
          <span><i className="is-confirmed" /> Confirmada</span>
          <span><i className="is-pending" /> Sin confirmar</span>
          <span><i className="is-recovered" /> Recuperada por Ruby</span>
          <span><i className="is-free" /> Libre: toca para dar cita</span>
          <span><i className="is-off" /> Fuera de horario</span>
        </div>
      </section>
    </div>
  );
}
