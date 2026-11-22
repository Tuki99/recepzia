"use client";

import { useState } from "react";
import { Avatar, Icon } from "@/components/ui";
import {
  BarberLoginControl,
  EditBarberForm,
  ExceptionForm,
  RemoveExceptionButton,
  ScheduleEditor,
  ServiceAssignment,
  ToggleBarberButton,
} from "@/components/staff/StaffControls";
import { WEEKDAYS_ABBR, minToHHMM } from "@/lib/constants";

type Panel = "profile" | "access" | "schedule";
type ServiceOption = { id: string; name: string };
type Schedule = { weekday: number; startMin: number; endMin: number };

export type StaffCardBarber = {
  id: string;
  name: string;
  title: string;
  phone: string;
  commission: number;
  hue: number;
  active: boolean;
  services: ServiceOption[];
  schedules: Schedule[];
  login: { username: string; active: boolean } | null;
  monthBookings: number;
  totalBookings: number;
};

export type StaffCardException = { id: string; dateLabel: string; note: string };

const DAYS = [1, 2, 3, 4, 5, 6, 0];

export default function StaffCard({
  barber,
  serviceOptions,
  exceptions,
}: {
  barber: StaffCardBarber;
  serviceOptions: ServiceOption[];
  exceptions: StaffCardException[];
}) {
  const [panel, setPanel] = useState<Panel>("profile");
  const daySchedule = new Map<number, Schedule>();
  for (const schedule of barber.schedules) {
    if (!daySchedule.has(schedule.weekday)) daySchedule.set(schedule.weekday, schedule);
  }
  const scheduledDays = daySchedule.size;
  const visibleServices = barber.services.slice(0, 3);
  const extraServices = Math.max(0, barber.services.length - visibleServices.length);

  const selectPanel = (next: Panel) => setPanel(next);
  const tabId = (name: Panel) => `staff-${barber.id}-${name}-tab`;
  const panelId = (name: Panel) => `staff-${barber.id}-${name}-panel`;

  return (
    <article className={`ruby-staff-card ${barber.active ? "" : "is-inactive"}`} aria-labelledby={`staff-${barber.id}-name`}>
      <header className="ruby-staff-card-head">
        <div className="ruby-staff-person">
          <Avatar name={barber.name} hue={barber.hue} size={52} online={barber.active} ring />
          <div>
            <h2 id={`staff-${barber.id}-name`}>{barber.name}</h2>
            <p>{barber.title || "Profesional"}</p>
          </div>
        </div>
        <div className="ruby-staff-state">
          <span className={`ruby-staff-state-label ${barber.active ? "is-active" : ""}`}>{barber.active ? "Activo" : "Pausado"}</span>
          <ToggleBarberButton id={barber.id} active={barber.active} />
        </div>
      </header>

      <dl className="ruby-staff-summary" aria-label={`Resumen de ${barber.name}`}>
        <div>
          <dt>Servicios</dt>
          <dd>{barber.services.length || "Sin asignar"}</dd>
        </div>
        <div>
          <dt>Agenda</dt>
          <dd>{scheduledDays ? `${scheduledDays} días` : "Sin horario"}</dd>
        </div>
        <div>
          <dt>Panel</dt>
          <dd>{barber.login ? (barber.login.active ? "Con acceso" : "Bloqueado") : "Sin acceso"}</dd>
        </div>
      </dl>

      <div className="ruby-staff-tabs" role="tablist" aria-label={`Gestionar a ${barber.name}`}>
        {([
          ["profile", "Perfil", "user"],
          ["access", "Acceso", "shield"],
          ["schedule", "Agenda", "calendar"],
        ] as const).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={tabId(key)}
            aria-selected={panel === key}
            aria-controls={panelId(key)}
            className={panel === key ? "is-active" : ""}
            onClick={() => selectPanel(key)}
          >
            <Icon name={icon} size={15} /> {label}
          </button>
        ))}
      </div>

      {panel === "profile" && (
        <section className="ruby-staff-panel" id={panelId("profile")} role="tabpanel" aria-labelledby={tabId("profile")}>
          <div className="ruby-staff-panel-copy">
            <h3>Perfil y servicios</h3>
            <p>Define cómo aparece el profesional y qué citas puede recibir.</p>
          </div>
          <div className="ruby-staff-services-preview" aria-label="Servicios asignados">
            {visibleServices.map((service) => <span key={service.id} className="ruby-badge ruby-badge-muted ruby-badge-sm">{service.name}</span>)}
            {extraServices > 0 && <span className="ruby-badge ruby-badge-muted ruby-badge-sm">+{extraServices}</span>}
            {barber.services.length === 0 && <span className="ruby-staff-empty-inline">Aún no puede recibir servicios.</span>}
          </div>
          <div className="ruby-staff-panel-actions">
            <EditBarberForm barber={barber} />
            <ServiceAssignment barberId={barber.id} services={serviceOptions} assignedIds={barber.services.map((service) => service.id)} />
          </div>
        </section>
      )}

      {panel === "access" && (
        <section className="ruby-staff-panel" id={panelId("access")} role="tabpanel" aria-labelledby={tabId("access")}>
          <div className="ruby-staff-panel-copy">
            <h3>Acceso individual</h3>
            <p>El profesional solo verá su agenda y las opciones permitidas para su rol.</p>
          </div>
          <BarberLoginControl barberId={barber.id} barberName={barber.name} login={barber.login} />
        </section>
      )}

      {panel === "schedule" && (
        <section className="ruby-staff-panel" id={panelId("schedule")} role="tabpanel" aria-labelledby={tabId("schedule")}>
          <div className="ruby-staff-panel-copy">
            <h3>Disponibilidad y ausencias</h3>
            <p>El horario controla los huecos que puede ofrecer la agenda.</p>
          </div>
          <ol className="ruby-staff-week" aria-label={`Horario semanal de ${barber.name}`}>
            {DAYS.map((weekday) => {
              const schedule = daySchedule.get(weekday);
              return (
                <li key={weekday} className={schedule ? "is-working" : ""}>
                  <span>{WEEKDAYS_ABBR[weekday]}</span>
                  <strong>{schedule ? `${minToHHMM(schedule.startMin)}–${minToHHMM(schedule.endMin)}` : "Libre"}</strong>
                </li>
              );
            })}
          </ol>
          <div className="ruby-staff-panel-actions">
            <ScheduleEditor barberId={barber.id} initial={barber.schedules} />
            <ExceptionForm barberId={barber.id} />
          </div>
          {exceptions.length > 0 && (
            <ul className="ruby-staff-exceptions" aria-label={`Próximas ausencias de ${barber.name}`}>
              {exceptions.map((exception) => (
                <li key={exception.id}>
                  <span><b>{exception.dateLabel}</b>{exception.note ? ` · ${exception.note}` : ""}</span>
                  <RemoveExceptionButton id={exception.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <footer className="ruby-staff-card-footer">
        <span><b>{barber.monthBookings}</b> citas este mes</span>
        <span><b>{barber.totalBookings}</b> en total</span>
      </footer>
    </article>
  );
}
