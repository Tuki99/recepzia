// Ficha de cliente: datos + fidelidad + historial. Owner edita; barber solo ve.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import ClientEditForm from "@/components/clients/ClientEditForm";
import { loyaltyConfig, stamps, nextVisitIsReward } from "@/lib/loyalty";
import { fmtTime, fmtDateShort, eur, WEEKDAYS_ABBR, type Role, type BookingStatus } from "@/lib/constants";
import { tenantPerms } from "@/lib/rbac";
import { clientAgendaScope, isOwnAgendaBarber, presentClientPhone } from "@/lib/client-privacy";
import { operationalColor } from "@/lib/brand";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, db, tenant } = await requireTenantContext();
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

  const [history, barbers, privateFields, ownRows] = await Promise.all([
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
        </div>

        <div className="bk-stats">
          <div><span className="bk-stat-v ruby-num">{displayVisits}</span><span className="bk-stat-l">visitas</span></div>
          {seesMoney ? (
            <div><span className="bk-stat-v ruby-num">{eur(displaySpent)} €</span><span className="bk-stat-l">gastado</span></div>
          ) : (
            <div><span className="bk-stat-v ruby-num">{ownAgendaOnly ? (ownFirstVisit ? fmtDateShort(ownFirstVisit) : "—") : fmtDateShort(client.createdAt)}</span><span className="bk-stat-l">{ownAgendaOnly ? "primera contigo" : "cliente desde"}</span></div>
          )}
          <div className={displayNoShows > 2 ? "is-bad" : ""}><span className="bk-stat-v ruby-num">{displayNoShows}</span><span className="bk-stat-l">no vino</span></div>
          {!ownAgendaOnly && loyalty.enabled && <div><span className="bk-stat-v ruby-num">{clientStamps}/{loyalty.target}</span><span className="bk-stat-l">sellos</span></div>}
        </div>

        {rewardNext && (
          <p className="cf-reward">Su <strong>próxima visita completa la tarjeta</strong>{loyalty.reward ? <>: <strong>{loyalty.reward}</strong></> : ""}. Ruby se lo recordará por WhatsApp.</p>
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
                <p className="ruby-card-sub">Lo que solo ves tú y lo que Ruby recuerda de este cliente</p>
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
