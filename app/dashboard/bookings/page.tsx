import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Avatar, Badge, Icon } from "@/components/ui";
import BookingRowActions from "@/components/bookings/BookingRowActions";
import { fmtTime, fmtDateShort, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";

const RANGES = [
  { key: "today", label: "Hoy" },
  { key: "upcoming", label: "Próximas" },
  { key: "past", label: "Pasadas" },
  { key: "all", label: "Todas" },
];
const STATUSES = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendientes" },
  { key: "confirmed", label: "Confirmadas" },
  { key: "completed", label: "Completadas" },
  { key: "cancelled", label: "Canceladas" },
  { key: "no_show", label: "No vino" },
];

function qs(base: Record<string, string | undefined>, patch: Record<string, string>) {
  const p = new URLSearchParams();
  Object.entries({ ...base, ...patch }).forEach(([k, v]) => v && v !== "all" && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; status?: string; barber?: string }>;
}) {
  const { session, db } = await requireTenantContext();
  const role = session.role as Role;
  const sp = await searchParams;
  const range = sp.range || "upcoming";
  const status = sp.status || "all";
  const barber = sp.barber || "all";
  const cur = { range, status, barber };

  const now = new Date();
  const where: Record<string, unknown> = {};
  if (range === "today") {
    const s = new Date(now); s.setHours(0, 0, 0, 0);
    const e = new Date(s); e.setDate(e.getDate() + 1);
    where.startAt = { gte: s, lt: e };
  } else if (range === "upcoming") where.startAt = { gte: now };
  else if (range === "past") where.startAt = { lt: now };
  if (status !== "all") where.status = status;
  if (role === "barber" && session.barberId) where.barberId = session.barberId;
  else if (barber !== "all") where.barberId = barber;

  const [bookings, barbers, counts] = await Promise.all([
    db.booking.findMany({
      where,
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: range === "past" ? "desc" : "asc" },
      take: 60,
    }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.booking.groupBy({ by: ["status"], _count: true, where: role === "barber" && session.barberId ? { barberId: session.barberId } : {} }),
  ]);

  const cnt = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const revenue = bookings.filter((b) => b.status !== "cancelled").reduce((s, b) => s + b.priceCents, 0);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Agenda"
        title="Reservas"
        sub={`${bookings.length} citas · €${eur(revenue)} en juego`}
        actions={
          <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-primary">
            <Icon name="plus" size={16} /> Nueva reserva
          </Link>
        }
      />

      {/* Chips de resumen */}
      <div className="ruby-stat-strip">
        <span className="ruby-chip-stat is-success"><Icon name="check" size={14} /><span className="ruby-num">{cnt("confirmed")}</span><span className="ruby-chip-stat-label">confirmadas</span></span>
        <span className="ruby-chip-stat is-warning"><Icon name="clock" size={14} /><span className="ruby-num">{cnt("pending")}</span><span className="ruby-chip-stat-label">pendientes</span></span>
        <span className="ruby-chip-stat is-gold"><Icon name="star" size={14} /><span className="ruby-num">{cnt("completed")}</span><span className="ruby-chip-stat-label">completadas</span></span>
        <span className="ruby-chip-stat is-danger"><Icon name="x" size={14} /><span className="ruby-num">{cnt("no_show")}</span><span className="ruby-chip-stat-label">no vino</span></span>
      </div>

      {/* Filtros */}
      <div className="ruby-filters">
        <div className="ruby-filter-group">
          <span className="ruby-filter-label">Cuándo</span>
          <div className="ruby-segmented ruby-segmented-sm">
            {RANGES.map((r) => (
              <Link key={r.key} href={`/dashboard/bookings${qs(cur, { range: r.key })}`} className={range === r.key ? "is-active" : ""}>
                {r.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="ruby-filter-group">
          <span className="ruby-filter-label">Estado</span>
          <div className="ruby-pills">
            {STATUSES.map((s) => (
              <Link key={s.key} href={`/dashboard/bookings${qs(cur, { status: s.key })}`} className={`ruby-pill ${status === s.key ? "is-active" : ""}`}>
                {s.label}
              </Link>
            ))}
          </div>
        </div>
        {role !== "barber" && (
          <div className="ruby-filter-group ruby-filter-group-end">
            <span className="ruby-filter-label">Barbero</span>
            <div className="ruby-pills">
              <Link href={`/dashboard/bookings${qs(cur, { barber: "all" })}`} className={`ruby-pill ${barber === "all" ? "is-active" : ""}`}>Todos</Link>
              {barbers.map((b) => (
                <Link key={b.id} href={`/dashboard/bookings${qs(cur, { barber: b.id })}`} className={`ruby-pill ${barber === b.id ? "is-active" : ""}`}>
                  {b.name.split(" ")[0]}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tabla (desktop) */}
      <div className="ruby-card ruby-table-wrap ruby-desktop-only">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Servicio</th>
              <th>Barbero</th>
              <th>Estado</th>
              <th className="ruby-num-cell">Precio</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id}>
                <td>
                  <div className="ruby-table-date-d">{WEEKDAYS_ABBR[b.startAt.getDay()]} {fmtDateShort(b.startAt)}</div>
                  <div className="ruby-table-date-t">{fmtTime(b.startAt)}</div>
                </td>
                <td>
                  <div className="ruby-table-cli">
                    <Avatar name={b.client.name} size={32} vip={b.client.vip} />
                    <div>
                      <div className="ruby-table-cli-name">
                        {b.client.name}
                        {b.fromWaitlist && <span className="ruby-vip-tag" style={{ background: "var(--ruby)", color: "#fff" }}>RECUPERADA</span>}
                      </div>
                      <div className="ruby-table-cli-phone">{b.client.phone}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div className="ruby-table-sv">{b.service.name}</div>
                  <div className="ruby-table-sv-meta">{b.service.durationMin} min · {b.source === "whatsapp" ? "WhatsApp" : b.source === "walkin" ? "Sin cita" : "Panel"}</div>
                </td>
                <td>
                  <span className="ruby-table-staff" style={{ color: b.barber.color }}>
                    <span className="ruby-table-staff-dot" style={{ background: b.barber.color }} />
                    {b.barber.name.split(" ")[0]}
                  </span>
                </td>
                <td><Badge status={b.status as BookingStatus} size="sm" /></td>
                <td className="ruby-num-cell"><span className="ruby-num" style={{ color: "var(--gold)", fontFamily: "var(--font-display)", fontSize: 16 }}>€{eur(b.priceCents)}</span></td>
                <td><BookingRowActions bookingId={b.id} status={b.status} /></td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: "center", padding: 40, color: "var(--fg-2)" }}>No hay reservas con estos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cards (móvil) */}
      <div className="ruby-bookings-cards ruby-mobile-only">
        {bookings.map((b) => (
          <div key={b.id} className="ruby-bcard" style={{ ["--accent" as string]: b.barber.color }}>
            <div className="ruby-bcard-head">
              <div className="ruby-bcard-time">
                <span className="ruby-bcard-time-t">{fmtTime(b.startAt)}</span>
                <span className="ruby-bcard-time-d">{WEEKDAYS_ABBR[b.startAt.getDay()]} {fmtDateShort(b.startAt)}</span>
              </div>
              <Badge status={b.status as BookingStatus} size="sm" />
            </div>
            <div className="ruby-bcard-body">
              <Avatar name={b.client.name} size={40} vip={b.client.vip} />
              <div className="ruby-bcard-info">
                <div className="ruby-bcard-name">{b.client.name}</div>
                <div className="ruby-bcard-sv">{b.service.name}</div>
                <div className="ruby-bcard-staff"><span className="ruby-bcard-staff-dot" style={{ background: b.barber.color }} />{b.barber.name.split(" ")[0]}</div>
              </div>
              <div className="ruby-bcard-price">€{eur(b.priceCents)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
