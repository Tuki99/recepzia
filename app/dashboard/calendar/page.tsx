// Calendario grande: mes / quincena / semana. Server component puro, toda la
// navegación por Links. Clic en un día → agenda de ese día (/dashboard?date=).
import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Icon, EmptyState } from "@/components/ui";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, mondayOfYmd, monthGridYmd } from "@/lib/dates";
import { WEEKDAYS_ABBR, type Role } from "@/lib/constants";
import { operationalColor } from "@/lib/brand";

const VIEWS = [
  { key: "month", label: "Mes" },
  { key: "fortnight", label: "Quincena" },
  { key: "week", label: "Semana" },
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

  const view: ViewKey = (VIEWS.some((v) => v.key === sp.view) ? sp.view : "month") as ViewKey;
  const todayYmd = ymdInTz(new Date(), tz);
  const anchor = parseYmd(sp.date) ?? todayYmd;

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
  const href = (v: ViewKey, d: string) => `/dashboard/calendar?view=${v}&date=${d}`;

  const weekLabels = [1, 2, 3, 4, 5, 6, 0].map((d) => WEEKDAYS_ABBR[d]);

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
                href={`/dashboard?date=${ymd}`}
                className={`ruby-cal-cell ${isOut ? "is-out" : ""} ${isTodayD ? "is-today" : ""}`}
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
