import Link from "next/link";
import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import BookingRowActions from "@/components/bookings/BookingRowActions";
import WalkinExpress from "@/components/bookings/WalkinExpress";
import { verticalOf } from "@/lib/vertical";
import { tenantPerms } from "@/lib/rbac";
import { fmtTime, fmtDateShort, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";
import { loyaltyConfig, nextVisitIsReward } from "@/lib/loyalty";
import { presentClientPhone } from "@/lib/client-privacy";
import { operationalColor } from "@/lib/brand";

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
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const loyalty = loyaltyConfig(tenant);
  const v = verticalOf(tenant);
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  // "Barberos ven ingresos" (Ajustes): con el toggle OFF, el rol barbero no ve
  // precios ni facturación. Antes el flag se guardaba pero no se aplicaba.
  const seesMoney = role !== "barber" || tenant.barberSeesRevenue;
  // El barbero ve solo sus citas salvo que el dueño le deje ver todas las agendas.
  const ownList = role === "barber" && !perms.seesAllCalendars;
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
  if (ownList) where.barberId = session.barberId || "__sin_vincular__";
  else if (barber !== "all") where.barberId = barber;

  const [bookings, barbers, counts, services] = await Promise.all([
    db.booking.findMany({
      where,
      include: { client: true, barber: true, service: true },
      orderBy: { startAt: range === "past" ? "desc" : "asc" },
      take: 60,
    }),
    db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    // "Confirmadas" y "pendientes" cuentan solo las que están por venir: una
    // pendiente de hace semanas no es trabajo pendiente y descuadraba con la lista.
    db.booking.groupBy({
      by: ["status"],
      _count: true,
      where: {
        ...(ownList ? { barberId: session.barberId || "__sin_vincular__" } : {}),
        OR: [{ status: { notIn: ["pending", "confirmed"] } }, { startAt: { gte: now } }],
      },
    }),
    db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const activeFilters = (status !== "all" ? 1 : 0) + (barber !== "all" ? 1 : 0);
  const cnt = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const revenue = bookings.filter((b) => b.status !== "cancelled").reduce((s, b) => s + b.priceCents, 0);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Agenda"
        title="Lista de citas"
        sub={seesMoney ? `${bookings.length} citas · €${eur(revenue)} en juego` : `${bookings.length} citas`}
        actions={
          <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
            <WalkinExpress
              services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin }))}
              barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
              staffLabel={v.staffSingular}
            />
            <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-primary">
              <Icon name="plus" size={16} /> Nueva cita
            </Link>
          </span>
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
        <div className="ruby-desktop-only ruby-filters-extra">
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
        {!ownList && (
          <div className="ruby-filter-group ruby-filter-group-end">
            <span className="ruby-filter-label">{v.staffSingular}</span>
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
      </div>
      {/* Móvil: estado y profesional plegados; la lista aparece antes */}
      <details className="ruby-mobile-only ruby-filters-more">
        <summary>Filtros{activeFilters > 0 ? ` · ${activeFilters} activos` : ""}</summary>
        <div className="ruby-filters">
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
        {!ownList && (
          <div className="ruby-filter-group ruby-filter-group-end">
            <span className="ruby-filter-label">{v.staffSingular}</span>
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
      </details>

      {/* Tabla (desktop) */}
      <div className="ruby-card ruby-table-wrap ruby-desktop-only">
        <table className="ruby-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Servicio</th>
              <th>{v.staffSingular}</th>
              <th>Estado</th>
              {seesMoney && <th className="ruby-num-cell">Precio</th>}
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
                  <div className="ruby-table-cli-phone">{presentClientPhone(b.client.phone, perms.seesPhones)}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div className="ruby-table-sv">{b.service.name}</div>
                  <div className="ruby-table-sv-meta">{b.service.durationMin} min · {b.source === "whatsapp" ? "WhatsApp" : b.source === "walkin" ? "Sin cita" : "Panel"}</div>
                  {b.notes && <div className="ruby-table-sv-meta" style={{ color: "var(--gold-text)", marginTop: 2 }} title={b.notes}>✎ {b.notes.length > 60 ? b.notes.slice(0, 60) + "…" : b.notes}</div>}
                </td>
                <td>
                  <span className="ruby-table-staff" style={{ color: operationalColor(b.barber.color) }}>
                    <span className="ruby-table-staff-dot" style={{ background: operationalColor(b.barber.color) }} />
                    {b.barber.name.split(" ")[0]}
                  </span>
                </td>
                <td><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>{loyalty.enabled && (b.status === "pending" || b.status === "confirmed") && nextVisitIsReward(b.client.visits, loyalty.target) && <span title={`Esta visita completa su tarjeta${loyalty.reward ? `: ${loyalty.reward}` : ""}`} style={{ cursor: "help" }}>🎁</span>}<Badge status={b.status as BookingStatus} size="sm" /></span></td>
                {seesMoney && <td className="ruby-num-cell"><span className="ruby-num" style={{ color: "var(--gold-text)", fontFamily: "var(--font-display)", fontSize: 16 }}>€{eur(b.priceCents)}</span></td>}
                <td><BookingRowActions bookingId={b.id} status={b.status} /></td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr><td colSpan={seesMoney ? 7 : 6}>
                <EmptyState image={null} icon="calendar" title="Nada por aquí con estos filtros">
                  Prueba a cambiar el rango de fechas o el profesional, o crea una reserva nueva.
                </EmptyState>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cards (móvil) */}
      {/* Móvil (v4): filas compactas agrupadas por día; cada una abre su ficha con las acciones grandes */}
      <div className="bl ruby-mobile-only">
        {bookings.length === 0 && (
          <div className="ruby-card">
            <EmptyState compact image={null} icon="calendar" title="Nada por aquí con estos filtros">
              Prueba a cambiar el rango de fechas o el profesional.
            </EmptyState>
          </div>
        )}
        {bookings.map((b, i) => {
          const day = `${WEEKDAYS_ABBR[b.startAt.getDay()]} ${fmtDateShort(b.startAt)}`;
          const prev = i > 0 ? `${WEEKDAYS_ABBR[bookings[i - 1].startAt.getDay()]} ${fmtDateShort(bookings[i - 1].startAt)}` : "";
          return (
            <div key={b.id} className="bl-item">
              {day !== prev && <div className="bl-day">{day}</div>}
              <Link href={`/dashboard/bookings/${b.id}`} className="hoy-row bl-row">
                <span className="hoy-row-time ruby-num">{fmtTime(b.startAt)}</span>
                <span className="hoy-row-bar" style={{ background: operationalColor(b.barber.color) }} />
                <span className="hoy-row-main">
                  <span className="hoy-row-name">{b.client.name}{b.client.vip ? " ★" : ""}</span>
                  <span className="hoy-row-meta">{b.service.name} · {b.barber.name.split(" ")[0]}{b.source === "whatsapp" ? ` · por ${botName}` : ""}{seesMoney ? ` · ${eur(b.priceCents)} €` : ""}</span>
                </span>
                <span className="hoy-row-right">{b.fromWaitlist ? <Badge color="gold" size="sm">Recuperada</Badge> : <Badge status={b.status as BookingStatus} size="sm" />}</span>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
