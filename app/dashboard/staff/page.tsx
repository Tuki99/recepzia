import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead, Icon } from "@/components/ui";
import {
  NewBarberForm,
  ExceptionForm,
  RemoveExceptionButton,
} from "@/components/staff/StaffControls";
import StaffCard from "@/components/staff/StaffCard";
import { fmtDateShort } from "@/lib/constants";
import { verticalOf } from "@/lib/vertical";

export default async function StaffPage() {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const v = verticalOf(tenant);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [barbers, services, exceptions] = await Promise.all([
    db.barber.findMany({
      orderBy: [{ active: "desc" }, { sortOrder: "asc" }],
      include: {
        services: { include: { service: true } },
        schedules: true,
        user: { select: { email: true, active: true } },
        _count: { select: { bookings: true } },
      },
    }),
    db.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.scheduleException.findMany({ where: { date: { gte: now } }, orderBy: { date: "asc" }, take: 20 }),
  ]);

  const monthCounts = await db.booking.groupBy({
    by: ["barberId"],
    _count: true,
    where: { startAt: { gte: monthStart }, status: { in: ["confirmed", "completed"] } },
  });
  const monthOf = (id: string) => monthCounts.find((m) => m.barberId === id)?._count || 0;
  const serviceOptions = services.map((s) => ({ id: s.id, name: s.name }));
  const withAccess = barbers.filter((barber) => !!barber.user).length;
  const withoutSchedule = barbers.filter((barber) => barber.active && barber.schedules.length === 0).length;
  const activeCount = barbers.filter((b) => b.active).length;
  const teamMonth = monthCounts.reduce((s, m) => s + m._count, 0);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Gestión"
        title={v.staffPlural}
        sub={`${barbers.filter((b) => b.active).length} activos de ${barbers.length}`}
        actions={<NewBarberForm services={serviceOptions} staffSingular={v.staffSingular} staffTitle={v.staffTitleDefault} />}
      />

      {barbers.length > 0 && (
        <div className="hk-kpis" role="list" aria-label="Resumen del equipo">
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">En activo</span>
            <span className="hk-kpi-v ruby-num">{activeCount}</span>
            <span className="hk-kpi-d">{barbers.length - activeCount ? `${barbers.length - activeCount} de baja` : `de ${barbers.length} ${v.staffPlural.toLowerCase()}`}</span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Citas este mes</span>
            <span className="hk-kpi-v ruby-num">{teamMonth}</span>
            <span className="hk-kpi-d">confirmadas o hechas</span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Con acceso al panel</span>
            <span className="hk-kpi-v ruby-num">{withAccess}</span>
            <span className="hk-kpi-d">{barbers.length - withAccess ? `${barbers.length - withAccess} sin usuario` : "todos pueden entrar"}</span>
          </div>
          <div className={`hk-kpi ${withoutSchedule ? "is-gold" : ""}`} role="listitem">
            <span className="hk-kpi-l">Sin horario</span>
            <span className="hk-kpi-v ruby-num">{withoutSchedule}</span>
            <span className="hk-kpi-d">{withoutSchedule ? `${botName} no puede darles citas` : "todos con horario"}</span>
          </div>
          <div className="hk-kpi" role="listitem">
            <span className="hk-kpi-l">Libranzas próximas</span>
            <span className="hk-kpi-v ruby-num">{exceptions.length}</span>
            <span className="hk-kpi-d">{exceptions[0] ? `la primera, ${fmtDateShort(exceptions[0].date)}` : "ninguna apuntada"}</span>
          </div>
        </div>
      )}

      <div className="ruby-staff-grid ruby-stagger">
        {barbers.map((b) => {
          return (
            <StaffCard
              key={b.id}
              barber={{
                id: b.id,
                name: b.name,
                title: b.title,
                phone: b.phone,
                commission: b.commission,
                hue: b.hue,
                active: b.active,
                services: b.services.map((service) => ({ id: service.serviceId, name: service.service.name })),
                schedules: b.schedules.map((schedule) => ({ weekday: schedule.weekday, startMin: schedule.startMin, endMin: schedule.endMin })),
                login: b.user ? { username: b.user.email, active: b.user.active } : null,
                monthBookings: monthOf(b.id),
                totalBookings: b._count.bookings,
              }}
              serviceOptions={serviceOptions}
              exceptions={exceptions.filter((exception) => exception.barberId === b.id).map((exception) => ({ id: exception.id, dateLabel: fmtDateShort(exception.date), note: exception.note }))}
            />
          );
        })}
        {barbers.length === 0 && (
          <div className="ruby-card" style={{ gridColumn: "1 / -1", textAlign: "center", padding: 32, color: "var(--fg-2)" }}>
            Todavía no hay nadie en el equipo. Da de alta al primero para empezar a recibir reservas.
          </div>
        )}
      </div>

      <div className="ruby-card" style={{ marginTop: 24 }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title" style={{ fontSize: 16 }}><Icon name="calendar" size={15} /> Cierres de todo el negocio</h2>
            <p className="ruby-card-sub">Festivos u otros días que afectan a todo el equipo a la vez.</p>
          </div>
          <ExceptionForm barberId={null} />
        </div>
        {exceptions.filter((e) => !e.barberId).map((e) => (
          <div key={e.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", fontSize: 13 }}>
            <span>{fmtDateShort(e.date)}{e.note ? ` · ${e.note}` : ""}</span>
            <RemoveExceptionButton id={e.id} />
          </div>
        ))}
        {exceptions.filter((e) => !e.barberId).length === 0 && (
          <p style={{ fontSize: 13, color: "var(--fg-2)", padding: "6px 0" }}>Sin cierres próximos.</p>
        )}
      </div>
    </div>
  );
}
