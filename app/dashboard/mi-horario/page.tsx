import { requireTenantContext } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { tenantPerms } from "@/lib/rbac";
import { PageHead, EmptyState } from "@/components/ui";
import { ScheduleEditor, ExceptionForm, RemoveExceptionButton } from "@/components/staff/StaffControls";
import { fmtDateShort, WEEKDAYS, type Role } from "@/lib/constants";

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Mi horario (barbero): su semana y sus días libres. Editable si el dueño lo permite. */
export default async function MiHorarioPage() {
  const { session, db, tenant } = await requireTenantContext();
  const botName = botNameOf(tenant);
  const role = session.role as Role;
  const perms = tenantPerms(tenant, role);
  const barberId = session.barberId;

  if (!barberId) {
    return (
      <div className="ruby-screen">
        <PageHead eyebrow="Lo tuyo" title="Mi horario" />
        <div className="ruby-card">
          <EmptyState image={null} icon="clock" title="Tu acceso no está vinculado a un profesional">
            Pide al dueño que asocie tu usuario con tu ficha de profesional.
          </EmptyState>
        </div>
      </div>
    );
  }

  const [schedules, exceptions] = await Promise.all([
    db.schedule.findMany({ where: { barberId }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] }),
    db.scheduleException.findMany({ where: { barberId, date: { gte: new Date(Date.now() - 86400_000) } }, orderBy: { date: "asc" }, take: 20 }),
  ]);
  const editable = perms.canManageOwnSchedule;
  const order = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="ruby-screen mh">
      <PageHead
        eyebrow="Lo tuyo"
        title="Mi horario"
        sub={editable ? `Cambia tus horas y apunta tus días libres. ${botName} no dará citas fuera de tu horario.` : "Tu horario lo gestiona el dueño. Si necesitas un cambio, pídeselo."}
      />

      <section className="ruby-card mh-week">
        <h2 className="ruby-card-title">Semana</h2>
        <div className="mh-days">
          {order.map((d) => {
            const ranges = schedules.filter((s) => s.weekday === d);
            return (
              <div key={d} className="mh-day">
                <span className="mh-day-n">{WEEKDAYS[d]}</span>
                <span className="mh-day-h">{ranges.length ? ranges.map((r) => `${hhmm(r.startMin)}–${hhmm(r.endMin)}`).join(" · ") : "Libre"}</span>
              </div>
            );
          })}
        </div>
        {editable && <ScheduleEditor barberId={barberId} initial={schedules.map((s) => ({ weekday: s.weekday, startMin: s.startMin, endMin: s.endMin }))} />}
      </section>

      <section className="ruby-card mh-off">
        <h2 className="ruby-card-title">Días libres y vacaciones</h2>
        {exceptions.length === 0 ? (
          <p className="mh-empty">No tienes días libres apuntados.</p>
        ) : (
          <ul className="mh-list">
            {exceptions.map((e) => (
              <li key={e.id} className="mh-item">
                <span><strong>{fmtDateShort(e.date)}</strong>{e.startMin != null && e.endMin != null ? ` · ${hhmm(e.startMin)}–${hhmm(e.endMin)}` : " · todo el día"}{e.note ? ` · ${e.note}` : ""}</span>
                {editable && <RemoveExceptionButton id={e.id} />}
              </li>
            ))}
          </ul>
        )}
        {editable && <ExceptionForm barberId={barberId} />}
      </section>
    </div>
  );
}
