// Ficha de cliente: datos + fidelidad + historial. Owner edita; barber solo ve.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import ClientEditForm from "@/components/clients/ClientEditForm";
import { loyaltyConfig, stamps, nextVisitIsReward } from "@/lib/loyalty";
import { fmtTime, fmtDateShort, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";
import { tenantPerms } from "@/lib/rbac";
import { clientAgendaScope, isOwnAgendaBarber, presentClientPhone } from "@/lib/client-privacy";
import { operationalColor } from "@/lib/brand";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const isOwner = role === "owner" || role === "admin";
  const perms = tenantPerms(tenant, role);
  const seesMoney = perms.seesRevenue;
  const ownAgendaOnly = isOwnAgendaBarber(role, perms.seesAllCalendars);
  const ownBarberId = session.barberId || "__sin_vincular__";
  const { id } = await params;

  // La URL no es un permiso: un barbero sin agenda global sólo puede abrir
  // fichas de clientes que ya tienen una cita asignada a él.
  const client = await db.client.findFirst({
    where: { id, ...clientAgendaScope(role, perms.seesAllCalendars, session.barberId) },
    select: {
      id: true,
      name: true,
      phone: true,
      vip: true,
      blocked: true,
      visits: true,
      totalSpentCents: true,
      noShows: true,
      points: true,
      createdAt: true,
      preferredBarberId: true,
      preferredBarber: { select: { id: true, name: true, color: true } },
    },
  });
  if (!client) notFound();

  const [history, barbers, privateFields, ownRows, visitsDone, conv] = await Promise.all([
    db.booking.findMany({
      where: { clientId: id, ...(ownAgendaOnly ? { barberId: ownBarberId } : {}) },
      include: { barber: true, service: true },
      orderBy: { startAt: "desc" },
      take: 10,
    }),
    isOwner
      ? db.barber.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } })
      : Promise.resolve([]),
    // Email, notas internas, cumpleaños y memoria del bot no forman parte de
    // la ficha que consulta un barbero; ni siquiera se leen en esa rama.
    isOwner
      ? db.client.findFirst({
          where: { id },
          select: { email: true, notes: true, birthday: true, botNotes: true },
        })
      : Promise.resolve(null),
    ownAgendaOnly
      ? db.booking.groupBy({
          by: ["status"],
          where: { clientId: id, barberId: ownBarberId },
          _count: { _all: true },
          _sum: { priceCents: true },
          _min: { startAt: true },
        })
      : Promise.resolve([]),
    // Visitas hechas (las últimas 30) para saber cada cuánto viene y qué pide
    db.booking.findMany({
      where: { clientId: id, status: "completed", ...(ownAgendaOnly ? { barberId: ownBarberId } : {}) },
      select: { startAt: true, service: { select: { name: true } } },
      orderBy: { startAt: "desc" },
      take: 30,
    }),
    isOwner ? db.waConversation.findFirst({ where: { clientId: id }, select: { id: true } }) : Promise.resolve(null),
  ]);

  const loyalty = loyaltyConfig(tenant);
  const ownVisits = ownRows.find((row) => row.status === "completed")?._count._all ?? 0;
  const ownSpent = ownRows.find((row) => row.status === "completed")?._sum.priceCents ?? 0;
  const ownNoShows = ownRows.find((row) => row.status === "no_show")?._count._all ?? 0;
  const ownFirstVisit = ownRows.reduce<Date | null>((first, row) => {
    const date = row._min.startAt;
    return date && (!first || date < first) ? date : first;
  }, null);
  const displayVisits = ownAgendaOnly ? ownVisits : client.visits;
  const displaySpent = ownAgendaOnly ? ownSpent : client.totalSpentCents;
  const displayNoShows = ownAgendaOnly ? ownNoShows : client.noShows;
  const clientStamps = stamps(displayVisits, loyalty.target);
  const rewardNext = !ownAgendaOnly && loyalty.enabled && nextVisitIsReward(client.visits, loyalty.target);

  const digits = client.phone.replace(/[^\d]/g, "");

  // Ritmo del cliente: media entre visitas, última visita y cuándo le toca
  const DAY = 86400_000;
  const lastVisit = visitsDone[0]?.startAt ?? null;
  const avgEvery = visitsDone.length >= 2
    ? Math.round((visitsDone[0].startAt.getTime() - visitsDone[visitsDone.length - 1].startAt.getTime()) / DAY / (visitsDone.length - 1))
    : null;
  const sinceLast = lastVisit ? Math.floor((Date.now() - lastVisit.getTime()) / DAY) : null;
  const dueAt = lastVisit && avgEvery ? new Date(lastVisit.getTime() + avgEvery * DAY) : null;
  const overdue = dueAt != null && sinceLast != null && avgEvery != null && sinceLast > avgEvery + 7;
  const svcCount = new Map<string, number>();
  for (const v of visitsDone) svcCount.set(v.service.name, (svcCount.get(v.service.name) ?? 0) + 1);
  const fav = [...svcCount.entries()].sort((a, z) => z[1] - a[1])[0] ?? null;
  const agoLabel = (n: number) => (n === 0 ? "hoy" : n === 1 ? "ayer" : n < 31 ? `hace ${n} días` : `hace ${Math.round(n / 30)} ${Math.round(n / 30) === 1 ? "mes" : "meses"}`);
  const upcoming = history.filter((b) => b.startAt > new Date() && (b.status === "pending" || b.status === "confirmed")).reverse();
  const past = history.filter((b) => !upcoming.includes(b));

  const Row = ({ b }: { b: (typeof history)[number] }) => (
    <Link href={`/dashboard/bookings/${b.id}`} className="hoy-row cf-row">
      <span className="cf-row-date">
        <b className="ruby-num">{fmtTime(b.startAt)}</b>
        <small>{WEEKDAYS_ABBR[b.startAt.getDay()]} {fmtDateShort(b.startAt)}</small>
      </span>
      <span className="hoy-row-bar" style={{ background: operationalColor(b.barber.color) }} />
      <span className="hoy-row-main">
        <span className="hoy-row-name">{b.service.name}</span>
        <span className="hoy-row-meta">{b.barber.name.split(" ")[0]}{seesMoney ? ` · ${eur(b.priceCents)} €` : ""}</span>
      </span>
      <span className="hoy-row-right">{b.fromWaitlist ? <Badge color="gold" size="sm">Recuperada</Badge> : <Badge status={b.status as BookingStatus} size="sm" />}</span>
    </Link>
  );

  return (
    <div className="ruby-screen cf">
      <Link href="/dashboard/clients" className="bk-back"><Icon name="chevronL" size={16} /> Clientes</Link>

      <section className="bk-card">
        <div className="cf-head">
          <Avatar name={client.name} size={56} vip={!ownAgendaOnly && client.vip} />
          <div className="cf-id">
            <h1 className="bk-name">{client.name}</h1>
            <p className="cf-sub">
              {presentClientPhone(client.phone, perms.seesPhones)}
              {isOwner && privateFields?.email ? ` · ${privateFields.email}` : ""}
            </p>
            <div className="cf-tags">
              {!ownAgendaOnly && client.vip && <Badge color="gold" icon="star" size="sm">VIP</Badge>}
              {client.blocked && <Badge color="danger" icon="x" size="sm">Bloqueado</Badge>}
              {!ownAgendaOnly && client.preferredBarber && <Badge color="muted" size="sm">Suele ir con {client.preferredBarber.name.split(" ")[0]}</Badge>}
              {rewardNext && <Badge color="gold" icon="gem" size="sm">Premio en la próxima</Badge>}
            </div>
          </div>
        </div>

        <div className="cf-actions">
          {perms.canCreateBookings && (
            <Link href={`/dashboard/bookings/new?client=${client.id}`} className="ruby-btn ruby-btn-primary"><Icon name="plus" size={16} /> Nueva cita</Link>
          )}
          {perms.seesPhones && (
            <>
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="ruby-btn ruby-btn-secondary"><Icon name="whatsapp" size={18} /> WhatsApp</a>
              <a href={`tel:+${digits}`} className="ruby-btn ruby-btn-secondary"><Icon name="phone" size={18} /> Llamar</a>
            </>
          )}
          {conv && (
            <Link href={`/dashboard/whatsapp/${conv.id}`} className="ruby-btn ruby-btn-secondary"><Icon name="chat" size={18} /> Chat con {botName}</Link>
          )}
        </div>

        <div className="hk-kpis cf-kpis" role="list">
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Visitas</span>
            <span className="hk-kpi-v ruby-num">{displayVisits}</span>
            <span className="hk-kpi-d">{ownAgendaOnly ? (ownFirstVisit ? `contigo desde ${fmtDateShort(ownFirstVisit)}` : "contigo") : `cliente desde ${fmtDateShort(client.createdAt)}`}</span>
          </div>
          <div className={`hk-kpi ${overdue ? "is-gold" : ""}`} role="listitem">
            <span className="hk-kpi-l">Viene cada</span>
            <span className="hk-kpi-v ruby-num">{avgEvery ? `${avgEvery} días` : "—"}</span>
            <span className="hk-kpi-d">
              {sinceLast == null ? "aún sin visitas" : overdue ? `última ${agoLabel(sinceLast)}: le toca ya` : dueAt && upcoming.length === 0 && dueAt > new Date() ? `última ${agoLabel(sinceLast)} · le toca sobre el ${fmtDateShort(dueAt)}` : `última ${agoLabel(sinceLast)}`}
            </span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Suele pedir</span>
            <span className="hk-kpi-v cf-kpi-text">{fav ? fav[0] : "—"}</span>
            <span className="hk-kpi-d">{fav ? (fav[1] === visitsDone.length ? (visitsDone.length === 1 ? "en su única visita" : "en todas sus visitas") : `${fav[1]} de sus últimas ${visitsDone.length} visitas`) : "sin visitas hechas"}</span>
          </div>
          {seesMoney && (
            <div className="hk-kpi" role="listitem">
              <span className="hk-kpi-l">Gastado</span>
              <span className="hk-kpi-v ruby-num">{eur(displaySpent)} €</span>
              <span className="hk-kpi-d">{displayVisits ? `${eur(Math.round(displaySpent / Math.max(1, displayVisits)))} € por visita` : "—"}</span>
            </div>
          )}
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">No vino</span>
            <span className="hk-kpi-v ruby-num">{displayNoShows}</span>
            <span className={`hk-kpi-d ${displayNoShows > 2 ? "is-down" : ""}`}>{displayNoShows > 2 ? "ojo: falta a menudo" : displayNoShows ? "alguna vez" : "nunca ha fallado"}</span>
          </div>
          {!ownAgendaOnly && loyalty.enabled && (
            <div className="hk-kpi" role="listitem">
              <span className="hk-kpi-l">Sellos</span>
              <span className="hk-kpi-v ruby-num">{clientStamps}/{loyalty.target}</span>
              <span className="hk-bar"><i style={{ width: `${(clientStamps / Math.max(1, loyalty.target)) * 100}%` }} /></span>
            </div>
          )}
        </div>

        {rewardNext && (
          <p className="cf-reward">Su <strong>próxima visita completa la tarjeta</strong>{loyalty.reward ? <>: <strong>{loyalty.reward}</strong></> : ""}. {botName} se lo recordará por WhatsApp.</p>
        )}
      </section>

      <div className="cf-grid">
        <section className="cf-hist" aria-label="Citas">
          <h2 className="ruby-card-title">{upcoming.length ? "Próximas y anteriores" : "Historial"}</h2>
          {history.length === 0 ? (
            <div className="ruby-card">
              <EmptyState compact image={null} icon="calendar" title="Aún sin citas">Cuando reserve, sus citas aparecerán aquí.</EmptyState>
            </div>
          ) : (
            <div className="hoy-rows">
              {upcoming.map((b) => <Row key={b.id} b={b} />)}
              {upcoming.length > 0 && past.length > 0 && <div className="hoy-rows-sep">Anteriores</div>}
              {past.map((b) => <Row key={b.id} b={b} />)}
            </div>
          )}
          {ownAgendaOnly && <p className="cf-note">Solo ves las citas que tienes asignadas con este cliente.</p>}
        </section>

        {isOwner && (
          <section className="ruby-card cf-edit">
            <div className="ruby-card-head">
              <div>
                <h2 className="ruby-card-title">Datos y notas</h2>
                <p className="ruby-card-sub">Lo que solo ves tú y lo que {botName} recuerda de este cliente</p>
              </div>
            </div>
            <ClientEditForm
              client={{
                id: client.id,
                name: client.name,
                phone: client.phone,
                email: privateFields?.email ?? "",
                notes: privateFields?.notes ?? "",
                birthday: privateFields?.birthday ? privateFields.birthday.toISOString().slice(0, 10) : "",
                preferredBarberId: client.preferredBarberId ?? "",
                botNotes: privateFields?.botNotes ?? "",
                vip: client.vip,
                blocked: client.blocked,
              }}
              barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
            />
          </section>
        )}
      </div>
    </div>
  );
}
