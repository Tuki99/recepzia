import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { tenantPerms } from "@/lib/rbac";
import { loyaltyConfig, stamps } from "@/lib/loyalty";
import { Badge, Icon } from "@/components/ui";
import { fmtTime, eur, WEEKDAYS, type Role, type BookingStatus } from "@/lib/constants";
import { ymdInTz } from "@/lib/dates";
import BookingActions from "@/components/bookings/BookingActions";
import RescheduleForm from "@/components/bookings/RescheduleForm";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function maskPhone(p: string) {
  return p.length > 4 ? `${p.slice(0, 3)} ··· ${p.slice(-3)}` : "···";
}

/** Ficha de cita (v4): todo lo de esa cita y su cliente, con las acciones a mano. */
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, db, tenant } = await requireTenantContext();
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const isBarber = role === "barber";

  const b = await db.booking.findFirst({
    where: { id },
    include: { client: true, barber: true, service: true },
  });
  if (!b) notFound();
  if (isBarber && !perms.seesAllCalendars && b.barberId !== session.barberId) notFound();

  const history = await db.booking.findMany({
    where: { clientId: b.clientId, id: { not: b.id }, status: { in: ["completed", "no_show"] } },
    include: { service: { select: { name: true } }, barber: { select: { name: true } } },
    orderBy: { startAt: "desc" },
    take: 4,
  });

  const tz = tenant.timezone;
  const day = new Date(ymdInTz(b.startAt, tz) + "T12:00:00Z");
  const when = `${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()} de ${MONTHS[day.getUTCMonth()]}`;
  const seesMoney = !isBarber || tenant.barberSeesRevenue;
  const loyalty = loyaltyConfig(tenant);
  const digits = b.client.phone.replace(/[^\d]/g, "");
  const canAct = !isBarber || perms.canCreateBookings || b.barberId === session.barberId;
  const backYmd = ymdInTz(b.startAt, tz);
  const isOpen = b.status === "pending" || b.status === "confirmed";
  const moveBarbers = isOpen && canAct
    ? await db.barber.findMany({
        where: {
          active: true,
          services: { some: { serviceId: b.serviceId } },
          ...(isBarber && !(perms.seesAllCalendars && perms.canCreateBookings) ? { id: b.barberId } : {}),
        },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true },
      })
    : [];

  return (
    <div className="ruby-screen bk">
      <Link href={`/dashboard/calendar?view=day&date=${backYmd}`} className="bk-back"><Icon name="chevronL" size={16} /> Agenda del día</Link>

      <section className="bk-card">
        <div className="bk-top">
          <span className="bk-when">{when.charAt(0).toUpperCase() + when.slice(1)} · {fmtTime(b.startAt)}–{fmtTime(b.endAt)} · {b.barber.name.split(" ")[0]}</span>
          {b.fromWaitlist ? <Badge color="gold">Recuperada por Ruby</Badge> : <Badge status={b.status as BookingStatus} />}
        </div>
        <h1 className="bk-name">{b.client.name}{b.client.vip ? " ★" : ""}</h1>
        <p className="bk-svc">{b.service.name}{seesMoney ? ` · ${eur(b.priceCents)} €` : ""} · {b.service.durationMin} min{b.source === "whatsapp" ? " · reservada por Ruby" : ""}</p>

        <div className="bk-contact">
          {perms.seesPhones ? (
            <>
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="ruby-btn ruby-btn-secondary"><Icon name="whatsapp" size={18} /> WhatsApp</a>
              <a href={`tel:+${digits}`} className="ruby-btn ruby-btn-secondary"><Icon name="phone" size={18} /> Llamar</a>
            </>
          ) : (
            <span className="bk-phone">{maskPhone(b.client.phone)}</span>
          )}
        </div>

        <div className="bk-stats">
          <div><span className="bk-stat-v ruby-num">{b.client.visits}</span><span className="bk-stat-l">visitas</span></div>
          {loyalty.enabled && <div><span className="bk-stat-v ruby-num">{stamps(b.client.visits, loyalty.target)}/{loyalty.target}</span><span className="bk-stat-l">sellos</span></div>}
          <div><span className="bk-stat-v ruby-num">{b.client.noShows}</span><span className="bk-stat-l">no vino</span></div>
          {seesMoney && <div><span className="bk-stat-v ruby-num">{eur(b.client.totalSpentCents)} €</span><span className="bk-stat-l">gastado</span></div>}
        </div>

        {(b.notes || b.client.notes) && (
          <div className="bk-notes">
            {b.notes && <p><strong>Esta cita:</strong> {b.notes}</p>}
            {b.client.notes && <p><strong>Del cliente:</strong> {b.client.notes}</p>}
          </div>
        )}

        {history.length > 0 && (
          <div className="bk-history">
            <span className="bk-history-k">Últimas visitas</span>
            {history.map((h) => {
              const hd = new Date(ymdInTz(h.startAt, tz) + "T12:00:00Z");
              return (
                <span key={h.id} className="bk-history-row">
                  {hd.getUTCDate()} {MONTHS[hd.getUTCMonth()].slice(0, 3)} · {h.service.name} · {h.barber.name.split(" ")[0]} · {h.status === "no_show" ? "no vino" : "terminada"}
                </span>
              );
            })}
          </div>
        )}

        <Link href={`/dashboard/clients/${b.clientId}`} className="bk-link">Ver ficha completa del cliente <Icon name="chevronR" size={14} /></Link>
      </section>

      {isOpen && canAct && moveBarbers.length > 0 && (
        <RescheduleForm bookingId={b.id} serviceId={b.serviceId} barberId={b.barberId} barbers={moveBarbers} currentYmd={backYmd} clientName={b.client.name.split(" ")[0]} />
      )}
      {canAct && <BookingActions bookingId={b.id} status={b.status} clientName={b.client.name.split(" ")[0]} backHref={`/dashboard/calendar?view=day&date=${backYmd}`} />}
    </div>
  );
}
