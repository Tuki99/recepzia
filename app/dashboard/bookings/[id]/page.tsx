import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { tenantPerms } from "@/lib/rbac";
import { loyaltyConfig, stamps } from "@/lib/loyalty";
import { Badge, Icon } from "@/components/ui";
import { fmtTime, eur, WEEKDAYS, type Role, type BookingStatus } from "@/lib/constants";
import { ymdInTz } from "@/lib/dates";
import { operationalColor } from "@/lib/brand";
import BookingActions from "@/components/bookings/BookingActions";
import RescheduleForm from "@/components/bookings/RescheduleForm";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SOURCE: Record<string, string> = { whatsapp: "Reservada por {bot} (WhatsApp)", dashboard: "Creada desde el panel", walkin: "Sin cita (entró al local)" };

function maskPhone(p: string) {
  return p.length > 4 ? `${p.slice(0, 3)} ··· ${p.slice(-3)}` : "···";
}

/**
 * Ficha de cita (v5): en el PC, la cita y sus acciones a la izquierda y el
 * cliente (cifras, notas, historial y lo último que habló con Ruby) a la
 * derecha. En el móvil, todo en una columna con las acciones a mano.
 */
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const isBarber = role === "barber";
  const isOwner = role === "owner" || role === "admin";

  const b = await db.booking.findFirst({
    where: { id },
    include: { client: true, barber: true, service: true },
  });
  if (!b) notFound();
  if (isBarber && !perms.seesAllCalendars && b.barberId !== session.barberId) notFound();

  const tz = tenant.timezone;
  const backYmd = ymdInTz(b.startAt, tz);
  const isOpen = b.status === "pending" || b.status === "confirmed";
  const canAct = !isBarber || perms.canCreateBookings || b.barberId === session.barberId;

  const [history, moveBarbers, conv] = await Promise.all([
    db.booking.findMany({
      where: { clientId: b.clientId, id: { not: b.id }, status: { in: ["completed", "no_show"] } },
      include: { service: { select: { name: true } }, barber: { select: { name: true } } },
      orderBy: { startAt: "desc" },
      take: 4,
    }),
    isOpen && canAct
      ? db.barber.findMany({
          where: {
            active: true,
            services: { some: { serviceId: b.serviceId } },
            ...(isBarber && !(perms.seesAllCalendars && perms.canCreateBookings) ? { id: b.barberId } : {}),
          },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    // Las conversaciones son del negocio: solo las ve quien gestiona.
    isOwner
      ? db.waConversation.findFirst({
          where: { clientId: b.clientId },
          include: { messages: { orderBy: { createdAt: "desc" }, take: 3 } },
        })
      : Promise.resolve(null),
  ]);

  const day = new Date(backYmd + "T12:00:00Z");
  const when = `${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()} de ${MONTHS[day.getUTCMonth()]}`;
  const seesMoney = !isBarber || tenant.barberSeesRevenue;
  const loyalty = loyaltyConfig(tenant);
  const digits = b.client.phone.replace(/[^\d]/g, "");
  const fmtShort = (d: Date) => {
    const x = new Date(ymdInTz(d, tz) + "T12:00:00Z");
    return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()].slice(0, 3)}`;
  };

  return (
    <div className="ruby-screen bk bk2">
      <Link href={`/dashboard/calendar?view=day&date=${backYmd}`} className="bk-back"><Icon name="chevronL" size={16} /> Agenda del día</Link>

      <div className="bk-grid">
        <div className="bk-main">
          <section className="bk-card bk-appt" style={{ ["--c" as string]: operationalColor(b.barber.color) } as React.CSSProperties}>
            <div className="bk-top">
              <span className="bk-when">{when.charAt(0).toUpperCase() + when.slice(1)}</span>
              {b.fromWaitlist ? <Badge color="gold">Recuperada por {botName}</Badge> : <Badge status={b.status as BookingStatus} />}
            </div>
            <div className="bk-time ruby-num">{fmtTime(b.startAt)}<span>–{fmtTime(b.endAt)}</span></div>
            <h1 className="bk-name">{b.client.name}{b.client.vip ? " ★" : ""}</h1>
            <div className="bk-facts">
              <span><Icon name="scissors" size={15} /> {b.service.name} · {b.service.durationMin} min</span>
              <span><i className="bk-dot" /> {b.barber.name}</span>
              {seesMoney && <span><Icon name="money" size={15} /> {eur(b.priceCents)} €</span>}
              <span><Icon name={b.source === "whatsapp" ? "whatsapp" : "calendar"} size={15} /> {(SOURCE[b.source] ?? "Creada desde el panel").replace("{bot}", botName)} · {fmtShort(b.createdAt)}</span>
            </div>
            {b.notes && <div className="bk-notes"><p><strong>Nota de la cita:</strong> {b.notes}</p></div>}
          </section>

          {isOpen && canAct && moveBarbers.length > 0 && (
            <RescheduleForm bookingId={b.id} serviceId={b.serviceId} barberId={b.barberId} barbers={moveBarbers} currentYmd={backYmd} clientName={b.client.name.split(" ")[0]} />
          )}
          {canAct && <BookingActions bookingId={b.id} status={b.status} clientName={b.client.name.split(" ")[0]} backHref={`/dashboard/calendar?view=day&date=${backYmd}`} />}
        </div>

        <aside className="bk-side" aria-label="Cliente">
          <section className="bk-card">
            <div className="hk-card-head">
              <h2 className="hk-h2">Cliente</h2>
              <Link href={`/dashboard/clients/${b.clientId}`} className="hk-link">Ficha completa <Icon name="chevronR" size={14} /></Link>
            </div>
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
              <div className={b.client.noShows > 2 ? "is-bad" : ""}><span className="bk-stat-v ruby-num">{b.client.noShows}</span><span className="bk-stat-l">no vino</span></div>
              {seesMoney && <div><span className="bk-stat-v ruby-num">{eur(b.client.totalSpentCents)} €</span><span className="bk-stat-l">gastado</span></div>}
            </div>
            {b.client.notes && <div className="bk-notes"><p><strong>Del cliente:</strong> {b.client.notes}</p></div>}
            {history.length > 0 && (
              <div className="bk-history">
                <span className="bk-history-k">Últimas visitas</span>
                {history.map((h) => (
                  <Link key={h.id} href={`/dashboard/bookings/${h.id}`} className="bk-history-row">
                    <span className="ruby-num">{fmtShort(h.startAt)}</span>
                    <span>{h.service.name} · {h.barber.name.split(" ")[0]}</span>
                    <span className={h.status === "no_show" ? "is-bad" : ""}>{h.status === "no_show" ? "no vino" : "hecha"}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {conv && conv.messages.length > 0 && (
            <section className="bk-card bk-chat">
              <div className="hk-card-head">
                <h2 className="hk-h2">Lo último con {botName}</h2>
                <Link href={`/dashboard/whatsapp/${conv.id}`} className="hk-link">Abrir chat <Icon name="chevronR" size={14} /></Link>
              </div>
              <div className="bk-chat-msgs">
                {[...conv.messages].reverse().map((m) => (
                  <div key={m.id} className={`bk-msg ${m.direction === "out" ? "is-out" : ""}`}>
                    <span>{m.body.replace(/[*_]/g, "").slice(0, 160)}{m.body.length > 160 ? "…" : ""}</span>
                    <small>{m.direction === "out" ? (m.kind === "manual" ? "Tú" : botName) : b.client.name.split(" ")[0]} · {fmtShort(m.createdAt)} {fmtTime(m.createdAt)}</small>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
