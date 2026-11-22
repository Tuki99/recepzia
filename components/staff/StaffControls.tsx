"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import Drawer from "@/components/ui/Drawer";
import {
  createBarber,
  createBarberLogin,
  updateBarberLogin,
  updateBarber,
  toggleBarberActive,
  setBarberServices,
  setBarberSchedule,
  upsertScheduleException,
  removeScheduleException,
} from "@/app/actions/staff";
import { hhmmToMin, minToHHMM, WEEKDAYS_ABBR } from "@/lib/constants";

interface ServiceOption { id: string; name: string }
interface Range { startMin: number; endMin: number }
interface DaySchedule { weekday: number; ranges: Range[] }

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes…domingo

function emptyWeek(): DaySchedule[] {
  return WEEKDAY_ORDER.map((weekday) => ({ weekday, ranges: [] }));
}

function PasswordField({ id, value, onChange, visible, onVisibleChange, describedBy }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  describedBy: string;
}) {
  return (
    <div className="ruby-password-control">
      <input
        id={id}
        className="ruby-input"
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        minLength={10}
        maxLength={72}
        required
        autoComplete="new-password"
        aria-describedby={describedBy}
      />
      <button
        type="button"
        className="ruby-btn ruby-btn-ghost ruby-btn-sm"
        aria-controls={id}
        aria-pressed={visible}
        onClick={() => onVisibleChange(!visible)}
      >
        {visible ? "Ocultar" : "Ver"}
      </button>
    </div>
  );
}

function AccessCredentialFields({ prefix, username, password, onUsername, onPassword, showPassword, onShowPassword }: {
  prefix: string;
  username: string;
  password: string;
  onUsername: (value: string) => void;
  onPassword: (value: string) => void;
  showPassword: boolean;
  onShowPassword: (visible: boolean) => void;
}) {
  const usernameId = `${prefix}-username`;
  const passwordId = `${prefix}-password`;
  const usernameHelpId = `${prefix}-username-help`;
  const passwordHelpId = `${prefix}-password-help`;
  return (
    <div className="ruby-credentials-grid">
      <div className="ruby-field-stack">
        <label htmlFor={usernameId}>Usuario de acceso</label>
        <input
          id={usernameId}
          className="ruby-input"
          type="text"
          placeholder="Ej.: israel o israel@barberia.com"
          value={username}
          onChange={(event) => onUsername(event.target.value)}
          minLength={3}
          maxLength={80}
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck="false"
          aria-describedby={usernameHelpId}
        />
        <p id={usernameHelpId}>Es lo que el profesional escribirá para entrar. Puede ser un nombre corto o su email.</p>
      </div>
      <div className="ruby-field-stack">
        <label htmlFor={passwordId}>Contraseña temporal</label>
        <PasswordField id={passwordId} value={password} onChange={onPassword} visible={showPassword} onVisibleChange={onShowPassword} describedBy={passwordHelpId} />
        <p id={passwordHelpId}>Elige una clave de 10 a 72 caracteres y compártela de forma privada. El profesional podrá cambiarla después.</p>
      </div>
    </div>
  );
}

// ---------- Alta / edición de barbero ----------

export function ToggleBarberButton({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={`ruby-toggle ${active ? "is-on" : ""}`}
      disabled={pending}
      onClick={() => start(async () => { await toggleBarberActive(id); router.refresh(); })}
      title={active ? "Desactivar" : "Activar"}
      aria-label={active ? "Desactivar profesional" : "Activar profesional"}
      aria-pressed={active}
    >
      <span className="ruby-toggle-track"><span className="ruby-toggle-knob" /></span>
    </button>
  );
}

export function NewBarberForm({ services, staffSingular = "Barbero", staffTitle = "Barbero" }: { services: ServiceOption[]; staffSingular?: string; staffTitle?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState(staffTitle);
  const [phone, setPhone] = useState("");
  const [withLogin, setWithLogin] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggleService = (id: string) => setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await createBarber({
        barber: { name, title, phone: phone || undefined },
        login: withLogin ? { username, password } : undefined,
      });
      if (!res.ok) { setError(res.error); return; }
      if (serviceIds.length) await setBarberServices(res.id, serviceIds);
      setName(""); setTitle(staffTitle); setPhone(""); setWithLogin(false); setUsername(""); setPassword(""); setShowPassword(false); setServiceIds([]);
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <button
        type="button"
        className="ruby-btn ruby-btn-primary"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="plus" size={16} /> Nuevo {staffSingular.toLowerCase()}
      </button>
      <Drawer
        open={open}
        onClose={() => { setOpen(false); setError(null); }}
        eyebrow="Equipo"
        title={`Nuevo ${staffSingular.toLowerCase()}`}
        width={620}
      >
        <form className="ruby-staff-form ruby-staff-drawer-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <p className="ruby-staff-form-intro">Crea su ficha de agenda y, si lo necesitas, deja preparado su acceso privado al panel.</p>
        <div className="ruby-staff-form-grid">
          <div className="ruby-field-stack">
            <label htmlFor="new-barber-name">Nombre del profesional</label>
            <input id="new-barber-name" className="ruby-input" placeholder="Ej.: Israel García" value={name} onChange={(event) => setName(event.target.value)} required aria-describedby="new-barber-name-help" />
            <p id="new-barber-name-help">Es el nombre que veréis en la agenda y en las citas.</p>
          </div>
          <div className="ruby-field-stack">
            <label htmlFor="new-barber-title">Puesto o especialidad</label>
            <input id="new-barber-title" className="ruby-input" placeholder={`Ej.: ${staffTitle}`} value={title} onChange={(event) => setTitle(event.target.value)} aria-describedby="new-barber-title-help" />
            <p id="new-barber-title-help">Se muestra junto a su nombre. Puedes cambiarlo después.</p>
          </div>
          <div className="ruby-field-stack">
            <label htmlFor="new-barber-phone">Teléfono de contacto <span aria-hidden="true">(opcional)</span></label>
            <input id="new-barber-phone" className="ruby-input" type="tel" placeholder="Ej.: +34 600 00 00 00" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" aria-describedby="new-barber-phone-help" />
            <p id="new-barber-phone-help">Solo para gestión interna; no se muestra a los clientes.</p>
          </div>
        </div>

        {services.length > 0 && (
          <fieldset className="ruby-staff-services">
            <legend>Servicios que puede realizar</legend>
            <p>Solo aparecerá disponible al reservar estos servicios.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {services.map((s) => (
                <label key={s.id} className="ruby-service-choice">
                  <input type="checkbox" checked={serviceIds.includes(s.id)} onChange={() => toggleService(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className="ruby-access-toggle">
          <input type="checkbox" checked={withLogin} onChange={(event) => setWithLogin(event.target.checked)} aria-describedby="new-barber-access-help" />
          <span><strong>Crear acceso al panel</strong><small id="new-barber-access-help">Le permitirá ver su agenda y trabajar con los permisos de profesional.</small></span>
        </label>
        {withLogin && (
          <section className="ruby-login-section" aria-labelledby="new-barber-login-title">
            <h3 id="new-barber-login-title">Credenciales de acceso</h3>
            <AccessCredentialFields prefix="new-barber" username={username} password={password} onUsername={setUsername} onPassword={setPassword} showPassword={showPassword} onShowPassword={setShowPassword} />
          </section>
        )}

          <div className="ruby-drawer-form-actions">
            <button type="submit" className="ruby-btn ruby-btn-primary" disabled={pending || !name.trim() || (withLogin && (!username.trim() || password.length < 10))}>
              {pending ? "Guardando…" : `Crear ${staffSingular.toLowerCase()}`}
            </button>
            <button type="button" className="ruby-btn ruby-btn-ghost" onClick={() => { setOpen(false); setError(null); }}>Cancelar</button>
          </div>
          {error && <p className="ruby-form-error" role="alert">{error}</p>}
        </form>
      </Drawer>
    </>
  );
}

/** Gestión del acceso en fichas ya creadas. Antes solo se ofrecía un reset,
 * incluso a profesionales sin usuario, lo que hacía que el dueño no pudiera
 * otorgar acceso desde esta misma pantalla. */
export function BarberLoginControl({ barberId, barberName, login }: {
  barberId: string;
  barberName: string;
  login: { username: string; active: boolean } | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(login?.username || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (login && !open) {
    return (
      <div className="ruby-access-panel">
        <div className="ruby-access-status">
          <span className={`ruby-access-dot ${login.active ? "is-active" : ""}`} aria-hidden="true" />
          <div>
            <strong>{login.active ? "Acceso al panel activo" : "Acceso al panel bloqueado"}</strong>
            <span>Usuario: {login.username}</span>
          </div>
        </div>
        <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen(true)}>Editar acceso</button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="ruby-access-panel">
        <div className="ruby-access-status">
          <span className="ruby-access-dot" aria-hidden="true" />
          <div><strong>Sin acceso al panel</strong><span>Este profesional todavía no puede iniciar sesión.</span></div>
        </div>
        <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => setOpen(true)}>Crear acceso</button>
      </div>
    );
  }

  const save = () => start(async () => {
    setError(null);
    const res = login
      ? await updateBarberLogin(barberId, { username, password })
      : await createBarberLogin(barberId, { username, password });
    if (!res.ok) { setError(res.error); return; }
    setPassword("");
    setShowPassword(false);
    setOpen(false);
    router.refresh();
  });

  return (
    <form className="ruby-login-form ruby-login-form-card" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <h3>{login ? `Editar acceso de ${barberName}` : `Crear acceso para ${barberName}`}</h3>
      <p>{login ? "Al guardar, su sesión actual se cerrará y deberá entrar con las nuevas credenciales." : "Crea las credenciales que este profesional usará para entrar a su panel."}</p>
      <AccessCredentialFields prefix={`barber-${barberId}`} username={username} password={password} onUsername={setUsername} onPassword={setPassword} showPassword={showPassword} onShowPassword={setShowPassword} />
      <div className="ruby-inline-form">
        <button type="submit" className="ruby-btn ruby-btn-primary ruby-btn-sm" disabled={pending || !username.trim() || password.length < 10}>{pending ? "Guardando…" : login ? "Guardar credenciales" : "Crear acceso"}</button>
        <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => { setOpen(false); setError(null); setPassword(""); setShowPassword(false); }}>Cancelar</button>
      </div>
      {error && <p className="ruby-form-error" role="alert">{error}</p>}
    </form>
  );
}

export function EditBarberForm({ barber }: { barber: { id: string; name: string; title: string; phone: string; commission: number } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(barber.name);
  const [title, setTitle] = useState(barber.title);
  const [phone, setPhone] = useState(barber.phone);
  const [commission, setCommission] = useState(String(barber.commission));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await updateBarber(barber.id, { name, title, phone: phone || undefined, commission: parseInt(commission) || 0 });
      if (!res.ok) { setError(res.error); return; }
      setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen(true)}>
        <Icon name="pencil" size={14} /> Editar perfil
      </button>
    );
  }
  return (
    <form className="ruby-edit-barber-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <fieldset>
        <legend>Editar perfil de {barber.name}</legend>
        <div className="ruby-edit-barber-grid">
          <div className="ruby-field-stack">
            <label htmlFor={`edit-${barber.id}-name`}>Nombre del profesional</label>
            <input id={`edit-${barber.id}-name`} className="ruby-input" value={name} onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="ruby-field-stack">
            <label htmlFor={`edit-${barber.id}-title`}>Puesto o especialidad</label>
            <input id={`edit-${barber.id}-title`} className="ruby-input" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="ruby-field-stack">
            <label htmlFor={`edit-${barber.id}-phone`}>Teléfono de contacto <span aria-hidden="true">(opcional)</span></label>
            <input id={`edit-${barber.id}-phone`} className="ruby-input" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" />
          </div>
          <div className="ruby-field-stack">
            <label htmlFor={`edit-${barber.id}-commission`}>Comisión interna (%)</label>
            <input id={`edit-${barber.id}-commission`} className="ruby-input" type="number" min={0} max={100} value={commission} onChange={(event) => setCommission(event.target.value)} aria-describedby={`edit-${barber.id}-commission-help`} />
            <p id={`edit-${barber.id}-commission-help`}>Solo para tus cálculos internos.</p>
          </div>
        </div>
      </fieldset>
      <div className="ruby-inline-form">
        <button type="submit" className="ruby-btn ruby-btn-primary ruby-btn-sm" disabled={pending || !name.trim()}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { setOpen(false); setError(null); }}>Cancelar</button>
      </div>
      {error && <p className="ruby-form-error" role="alert">{error}</p>}
    </form>
  );
}

export function ServiceAssignment({ barberId, services, assignedIds }: { barberId: string; services: ServiceOption[]; assignedIds: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>(assignedIds);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const save = () => start(async () => {
    setError(null);
    const res = await setBarberServices(barberId, ids);
    if (!res.ok) { setError(res.error); return; }
    setOpen(false);
    router.refresh();
  });

  if (!open) {
    return (
      <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen(true)}>
        <Icon name="scissors" size={13} /> Editar servicios
      </button>
    );
  }
  return (
    <form className="ruby-staff-action-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <fieldset>
        <legend>Servicios que puede realizar</legend>
        <p>La agenda solo ofrecerá este profesional para los servicios que selecciones.</p>
        <div className="ruby-staff-choice-grid">
        {services.map((s) => (
          <label key={s.id} className="ruby-service-choice">
            <input type="checkbox" checked={ids.includes(s.id)} onChange={() => toggle(s.id)} />
            {s.name}
          </label>
        ))}
        </div>
      </fieldset>
      <div className="ruby-inline-form">
        <button type="submit" className="ruby-btn ruby-btn-primary ruby-btn-sm" disabled={pending}>{pending ? "Guardando…" : "Guardar servicios"}</button>
        <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { setOpen(false); setError(null); }}>Cancelar</button>
      </div>
      {error && <p className="ruby-form-error" role="alert">{error}</p>}
    </form>
  );
}

// ---------- Horario ----------

export function ScheduleEditor({ barberId, initial }: { barberId: string; initial: { weekday: number; startMin: number; endMin: number }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [week, setWeek] = useState<DaySchedule[]>(() => {
    const base = emptyWeek();
    for (const s of initial) {
      const day = base.find((d) => d.weekday === s.weekday);
      day?.ranges.push({ startMin: s.startMin, endMin: s.endMin });
    }
    return base;
  });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const addRange = (weekday: number) =>
    setWeek((prev) => prev.map((d) => (d.weekday === weekday ? { ...d, ranges: [...d.ranges, { startMin: 540, endMin: 1200 }] } : d)));
  const removeRange = (weekday: number, idx: number) =>
    setWeek((prev) => prev.map((d) => (d.weekday === weekday ? { ...d, ranges: d.ranges.filter((_, i) => i !== idx) } : d)));
  const updateRange = (weekday: number, idx: number, field: "startMin" | "endMin", hhmm: string) =>
    setWeek((prev) =>
      prev.map((d) =>
        d.weekday === weekday
          ? { ...d, ranges: d.ranges.map((r, i) => (i === idx ? { ...r, [field]: hhmmToMin(hhmm) } : r)) }
          : d
      )
    );

  const save = () =>
    start(async () => {
      setError(null);
      const res = await setBarberSchedule(barberId, week);
      if (!res.ok) { setError(res.error); return; }
      setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen(true)}>
        <Icon name="clock" size={13} /> Editar horario
      </button>
    );
  }
  return (
    <form className="ruby-staff-action-form ruby-schedule-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <fieldset>
        <legend>Horario semanal</legend>
        <p>Añade una o varias franjas por día. Si un día no tiene franja, la agenda lo considera libre.</p>
      {week.map((d) => (
        <div key={d.weekday} className="ruby-schedule-day">
          <h4>{WEEKDAYS_ABBR[d.weekday]}</h4>
          {d.ranges.length === 0 && <span className="ruby-schedule-free">Sin horario</span>}
          {d.ranges.map((r, i) => (
            <div key={i} className="ruby-schedule-range">
              <label>
                <span>Desde</span>
                <input className="ruby-input" type="time" step={900} value={minToHHMM(r.startMin)} onChange={(e) => updateRange(d.weekday, i, "startMin", e.target.value)} aria-label={`${WEEKDAYS_ABBR[d.weekday]} inicio franja ${i + 1}`} />
              </label>
              <label>
                <span>Hasta</span>
                <input className="ruby-input" type="time" step={900} value={minToHHMM(r.endMin)} onChange={(e) => updateRange(d.weekday, i, "endMin", e.target.value)} aria-label={`${WEEKDAYS_ABBR[d.weekday]} fin franja ${i + 1}`} />
              </label>
              <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => removeRange(d.weekday, i)}>Quitar</button>
            </div>
          ))}
          {d.ranges.length < 3 && (
            <button type="button" className="ruby-schedule-add" onClick={() => addRange(d.weekday)}><Icon name="plus" size={13} /> Añadir franja</button>
          )}
        </div>
      ))}
      </fieldset>
      <div className="ruby-inline-form">
        <button type="submit" className="ruby-btn ruby-btn-primary ruby-btn-sm" disabled={pending}>{pending ? "Guardando…" : "Guardar horario"}</button>
        <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { setOpen(false); setError(null); }}>Cancelar</button>
      </div>
      {error && <p className="ruby-form-error" role="alert">{error}</p>}
    </form>
  );
}

// ---------- Excepciones (vacaciones / festivos) ----------

export function ExceptionForm({ barberId }: { barberId: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await upsertScheduleException(barberId, { date, type: "off", note });
      if (!res.ok) { setError(res.error); return; }
      setDate(""); setNote(""); setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button type="button" className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen(true)}>
        <Icon name="plus" size={13} /> Día libre / vacaciones
      </button>
    );
  }
  return (
    <form className="ruby-staff-action-form ruby-exception-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <fieldset>
        <legend>Añadir día no disponible</legend>
        <p>{barberId ? "Esta ausencia solo afectará a la agenda de este profesional." : "Este cierre afectará a toda la agenda de la barbería."}</p>
        <div className="ruby-exception-fields">
          <div className="ruby-field-stack">
            <label htmlFor={`exception-${barberId || "all"}-date`}>Fecha</label>
            <input id={`exception-${barberId || "all"}-date`} className="ruby-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="ruby-field-stack">
            <label htmlFor={`exception-${barberId || "all"}-note`}>Motivo <span aria-hidden="true">(opcional)</span></label>
            <input id={`exception-${barberId || "all"}-note`} className="ruby-input" placeholder="Ej.: vacaciones" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      </fieldset>
      <div className="ruby-inline-form">
        <button type="submit" className="ruby-btn ruby-btn-primary ruby-btn-sm" disabled={pending || !date}>{pending ? "Guardando…" : "Guardar día libre"}</button>
        <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { setOpen(false); setError(null); }}>Cancelar</button>
      </div>
      {error && <p className="ruby-form-error" role="alert">{error}</p>}
    </form>
  );
}

export function RemoveExceptionButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="ruby-icon-btn"
      aria-label="Eliminar excepción"
      disabled={pending}
      onClick={() => start(async () => { await removeScheduleException(id); router.refresh(); })}
    >
      <Icon name="trash" size={13} />
    </button>
  );
}
