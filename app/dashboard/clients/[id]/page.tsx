// Ficha de cliente: datos + fidelidad + historial. Owner edita; barber solo ve.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Avatar, Badge, StatTile, Icon, EmptyState } from "@/components/ui";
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

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Clientes"
        title={client.name}
        sub={`${presentClientPhone(client.phone, perms.seesPhones)}${isOwner && privateFields?.email ? ` · ${privateFields.email}` : ""}`}
        actions={
          <span style={{ display: "inline-flex", gap: 8 }}>
            {perms.canCreateBookings && (
              <Link href={`/dashboard/bookings/new?client=${client.id}`} className="ruby-btn ruby-btn-primary">
                <Icon name="plus" size={15} /> Nueva reserva
              </Link>
            )}
            <Link href="/dashboard/clients" className="ruby-btn ruby-btn-ghost">
              ← Volver
            </Link>
          </span>
        }
      />

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: -8 }}>
        <Avatar name={client.name} size={44} vip={!ownAgendaOnly && client.vip} />
        {!ownAgendaOnly && client.vip && <Badge color="gold" icon="star" size="sm">VIP</Badge>}
        {client.blocked && <Badge color="danger" icon="x" size="sm">Bloqueado</Badge>}
        {!ownAgendaOnly && client.preferredBarber && (
          <Badge color="muted" size="sm">Suele ir con {client.preferredBarber.name.split(" ")[0]}</Badge>
        )}
      </div>

      <div className="ruby-grid ruby-grid-4 ruby-stagger">
        <StatTile label="Visitas" value={displayVisits} icon="calendar" accent="ruby" />
        {seesMoney ? (
          <StatTile label="Gastado" value={`€${eur(displaySpent)}`} icon="money" accent="gold" />
        ) : (
          <StatTile label={ownAgendaOnly ? "Primera cita contigo" : "Cliente desde"} value={ownAgendaOnly ? (ownFirstVisit ? fmtDateShort(ownFirstVisit) : "—") : fmtDateShort(client.createdAt)} icon="clock" accent="gold" />
        )}
        <StatTile label="No-shows" value={displayNoShows} icon="user" accent={displayNoShows > 2 ? "danger" : "success"} />
        {!ownAgendaOnly && loyalty.enabled ? (
          <StatTile label="Sellos" value={`${clientStamps}/${loyalty.target}`} icon="star" accent="violet" deltaLabel={rewardNext ? "¡premio en la próxima!" : loyalty.reward || undefined} />
        ) : ownAgendaOnly ? (
          <StatTile label="Fidelidad" value="—" icon="star" accent="violet" deltaLabel="Gestionada por el negocio" />
        ) : (
          <StatTile label="Puntos" value={client.points} icon="star" accent="violet" />
        )}
      </div>

      {rewardNext && (
        <div className="ruby-quick-tip" style={{ borderColor: "var(--gold)" }}>
          <Icon name="gem" size={14} />
          <span>
            Su <strong>próxima visita completa la tarjeta</strong>{loyalty.reward ? <>: <strong>{loyalty.reward}</strong></> : ""}. Ruby se lo recordará por WhatsApp.
          </span>
        </div>
      )}

      <div className="ruby-grid ruby-grid-12 ruby-stagger">
        <section className="ruby-card ruby-col-7">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Ficha</h2>
              <p className="ruby-card-sub">{isOwner ? "Edita los datos del cliente" : "Información de tus citas"}</p>
            </div>
          </div>
          {isOwner ? (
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
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13.5 }}>
              <div><strong>Contacto:</strong> {presentClientPhone(client.phone, perms.seesPhones)}</div>
              <div><strong>Acceso:</strong> Solo se muestran las citas que tienes asignadas con este cliente.</div>
            </div>
          )}
        </section>

        <section className="ruby-card ruby-col-5">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Historial</h2>
              <p className="ruby-card-sub">{ownAgendaOnly ? `Tus últimas ${history.length} citas con este cliente` : `Últimas ${history.length} citas`}</p>
            </div>
          </div>
          {history.length === 0 ? (
            <EmptyState compact image={null} icon="calendar" title="Aún sin citas">
              Cuando reserve, su historial aparecerá aquí.
            </EmptyState>
          ) : (
            <div className="ruby-citas">
              {history.map((b) => (
                <div key={b.id} className="ruby-cita">
                  <div className="ruby-cita-time">
                    <div className="ruby-cita-time-h">{fmtTime(b.startAt)}</div>
                    <div className="ruby-cita-time-dur">{WEEKDAYS_ABBR[b.startAt.getDay()]} {fmtDateShort(b.startAt)}</div>
                  </div>
                  <div className="ruby-cita-bar" style={{ background: operationalColor(b.barber.color) }} />
                  <div className="ruby-cita-main">
                    <div className="ruby-cita-name">{b.service.name}</div>
                    <div className="ruby-cita-meta">
                      <span style={{ color: operationalColor(b.barber.color) }}>{b.barber.name.split(" ")[0]}</span>
                    </div>
                  </div>
                  <div className="ruby-cita-right">
                    <Badge status={b.status as BookingStatus} size="sm" />
                    {seesMoney && <div className="ruby-cita-price">€{eur(b.priceCents)}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
