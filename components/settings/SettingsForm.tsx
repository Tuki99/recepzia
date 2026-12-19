"use client";
import { useBotName, useSector } from "@/components/BotName";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/feedback";
import { Icon } from "@/components/ui";
import { checkTelegramLinked, generateTelegramLink, unlinkTelegram, testTenantTelegram, updateTenantSettings } from "@/app/actions/manage";
import { BRAND_ACCENT_OPTIONS, BRAND_PRIMARY_OPTIONS, normaliseAccentColor, normalisePrimaryColor } from "@/lib/brand";

interface ShopData {
  telegramLinked: boolean;
  name: string;
  tagline: string;
  phone: string;
  address: string;
  city: string;
  primaryColor: string;
  accentColor: string;
  waitlistEnabled: boolean;
  depositEnabled: boolean;
  barberSeesRevenue: boolean;
  barberSeesAllCalendars: boolean;
  barberCanEditClients: boolean;
  barberCanManageOwnSchedule: boolean;
  barberCanCreateBookings: boolean;
  barberSeesClientPhones: boolean;
  loyaltyEnabled: boolean;
  loyaltyTarget: number;
  loyaltyReward: string;
  autoBlockAbuse: boolean;
  digestEnabled: boolean;
  digestPhone: string;
  digestHour: number;
  reminderHours: string;
  weeklyReportEnabled: boolean;
  reviewEnabled: boolean;
  reviewUrl: string;
  botName: string;
  botTone: string;
  botGreeting: string;
  botPersona: string;
  botSchedule: string;
  botClosedMessage: string;
  bookingMinLeadMin: number;
  cancelWindowHours: number;
  offerTtlMin: number;
}

function Toggle({ on, onClick, label, desc }: { on: boolean; onClick: () => void; label: string; desc: string }) {
  return (
    <div className="ruby-setting-row">
      <div className="ruby-setting-info">
        <h4>{label}</h4>
        <p>{desc}</p>
      </div>
      <button type="button" className={`ruby-toggle ${on ? "is-on" : ""}`} onClick={onClick} aria-pressed={on} aria-label={`${label}: ${on ? "activado" : "desactivado"}`}>
        <span className="ruby-toggle-track"><span className="ruby-toggle-knob" /></span>
      </button>
    </div>
  );
}

export default function SettingsForm({ initial, cuenta, initialTab }: { initial: ShopData; cuenta?: React.ReactNode; initialTab?: "negocio" | "recepcionista" | "preferencias" | "telegram" | "cuenta" }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<"negocio" | "recepcionista" | "preferencias" | "telegram" | "cuenta">(initialTab ?? "negocio");
  const [s, setS] = useState(() => ({
    ...initial,
    primaryColor: normalisePrimaryColor(initial.primaryColor),
    accentColor: normaliseAccentColor(initial.accentColor),
  }));
  const [pending, start] = useTransition();
  const botName = useBotName();
  const sector = useSector();
  const [saved, setSaved] = useState(false);
  // Foto de lo último guardado: así se sabe si hay cambios pendientes.
  const [base, setBase] = useState(() => JSON.stringify(s));
  const dirty = JSON.stringify(s) !== base;

  const set = <K extends keyof ShopData>(k: K, v: ShopData[K]) => setS((p) => ({ ...p, [k]: v }));

  const save = () =>
    start(async () => {
      try {
        const result = await updateTenantSettings(s);
        if (!result.ok) {
          setSaved(false);
          toast("No se pudieron guardar los ajustes", {
            kind: "error",
            desc: result.error,
          });
          return;
        }
        setSaved(true);
        setBase(JSON.stringify(s));
        setTimeout(() => setSaved(false), 2500);
        router.refresh();
      } catch {
        setSaved(false);
        toast("No se pudieron guardar los ajustes", {
          kind: "error",
          desc: "Revisa la conexión e inténtalo de nuevo.",
        });
      }
    });

  const TABS = [
    { k: "negocio" as const, l: "Negocio", d: "Nombre, contacto y colores", i: "home" },
    { k: "recepcionista" as const, l: "Recepcionista", d: `Cómo habla y cuándo atiende ${botName}`, i: "sparkle" },
    { k: "preferencias" as const, l: "Avisos y fidelidad", d: "Recordatorios, reseñas, sellos y permisos", i: "bell" },
    { k: "telegram" as const, l: "Telegram", d: "Resumen diario en tu móvil", i: "send" },
    { k: "cuenta" as const, l: "Cuenta", d: "Tu contraseña", i: "shield" },
  ];
  return (
    <div className="st-layout">
      <nav className="st-nav" role="tablist" aria-label="Secciones de ajustes">
        {TABS.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} className={`st-tab ${tab === t.k ? "is-active" : ""}`} onClick={() => setTab(t.k)}>
            <span className="st-tab-i"><Icon name={t.i} size={18} /></span>
            <span className="st-tab-copy">
              <span className="st-tab-l">{t.l}</span>
              <span className="st-tab-d">{t.d}</span>
            </span>
          </button>
        ))}
      </nav>
      <div className="st-body">
      <section className="ruby-card" style={{ display: tab === "negocio" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Tu negocio</h2>
            <p className="ruby-card-sub">Datos e identidad que ve el cliente</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <div className="ruby-field"><label>Nombre</label><input className="ruby-input" value={s.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="ruby-field"><label>Eslogan</label><input className="ruby-input" value={s.tagline} onChange={(e) => set("tagline", e.target.value)} /></div>
          <div className="ruby-form-2col">
            <div className="ruby-field"><label>Teléfono</label><input className="ruby-input" value={s.phone} onChange={(e) => set("phone", e.target.value)} /></div>
            <div className="ruby-field"><label>Ciudad</label><input className="ruby-input" value={s.city} onChange={(e) => set("city", e.target.value)} /></div>
          </div>
          <div className="ruby-field"><label>Dirección</label><input className="ruby-input" value={s.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="ruby-form-2col">
            <div className="ruby-field">
              <label>Azul de identidad</label>
              <p className="ruby-field-help">La interfaz mantiene el azul institucional de Recepzia para que la agenda se lea siempre igual.</p>
              <div className="ruby-color-options" role="radiogroup" aria-label="Elegir azul de identidad">
                {BRAND_PRIMARY_OPTIONS.map((option) => {
                  const selected = s.primaryColor === option.value;
                  return <button key={option.value} type="button" role="radio" aria-checked={selected} className={`ruby-color-option ${selected ? "is-selected" : ""}`} onClick={() => set("primaryColor", option.value)}>
                    <span className="ruby-color-swatch" style={{ background: option.value }} aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>;
                })}
              </div>
            </div>
            <div className="ruby-field">
              <label>Acento</label>
              <p className="ruby-field-help">Usa el oro de la marca para avisos positivos, importes y acciones destacadas.</p>
              <div className="ruby-color-options" role="radiogroup" aria-label="Elegir acento de identidad">
                {BRAND_ACCENT_OPTIONS.map((option) => {
                  const selected = s.accentColor === option.value;
                  return <button key={option.value} type="button" role="radio" aria-checked={selected} className={`ruby-color-option ${selected ? "is-selected" : ""}`} onClick={() => set("accentColor", option.value)}>
                    <span className="ruby-color-swatch" style={{ background: option.value }} aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>;
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ruby-card" style={{ display: tab === "preferencias" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Cómo trabaja {botName}</h2>
            <p className="ruby-card-sub">Comportamiento del bot y el panel</p>
          </div>
        </div>
        <div className="ruby-settings-grid">
          <Toggle on={s.waitlistEnabled} onClick={() => set("waitlistEnabled", !s.waitlistEnabled)} label="Recuperación de huecos" desc={`Cuando se cancela una cita, ${botName} ofrece el hueco al siguiente de la lista de espera.`} />
          <Toggle on={s.barberSeesAllCalendars} onClick={() => set("barberSeesAllCalendars", !s.barberSeesAllCalendars)} label="El equipo ve todas las agendas" desc="Apagado: cada profesional solo ve y gestiona sus propias citas." />
          <Toggle on={s.barberCanCreateBookings} onClick={() => set("barberCanCreateBookings", !s.barberCanCreateBookings)} label="El equipo puede crear citas" desc="Apagado: solo tú (o recepción) agendáis; ellos solo consultan." />
          <Toggle on={s.barberCanEditClients} onClick={() => set("barberCanEditClients", !s.barberCanEditClients)} label="El equipo edita fichas de cliente" desc="Notas y datos de contacto. Bloquear, VIP y borrar siguen siendo solo tuyos." />
          <Toggle on={s.barberCanManageOwnSchedule} onClick={() => set("barberCanManageOwnSchedule", !s.barberCanManageOwnSchedule)} label="Cada uno gestiona su horario" desc="Sus franjas y días libres, nunca los de otros." />
          <Toggle on={s.barberSeesClientPhones} onClick={() => set("barberSeesClientPhones", !s.barberSeesClientPhones)} label="El equipo ve teléfonos de clientes" desc="Apagado: los teléfonos se enmascaran para el equipo." />
          <Toggle on={s.barberSeesRevenue} onClick={() => set("barberSeesRevenue", !s.barberSeesRevenue)} label={`${sector.staffPlural} ven ingresos`} desc="Si está activo, cada profesional ve su facturación y comisión. Útil si trabajan a comisión." />
          <Toggle on={s.autoBlockAbuse} onClick={() => set("autoBlockAbuse", !s.autoBlockAbuse)} label="Bloqueo automático por faltas de respeto" desc={`Ante insultos, ${botName} avisa con educación; si el cliente reitera, se despide, lo bloquea y te lo deja anotado. Lo desbloqueas desde su ficha.`} />
          <Toggle on={s.digestEnabled} onClick={() => set("digestEnabled", !s.digestEnabled)} label="Resumen diario al dueño" desc={`Cada noche, ${botName} te manda a tu móvil el resumen del día: citas, facturación, huecos recuperados y lo de mañana. (Hasta aprobar la plantilla de Meta, llega si has escrito a ${botName} en las últimas 24h).`} />
          {s.digestEnabled && (
            <div className="ruby-grid ruby-grid-2" style={{ gap: 10, paddingLeft: 4 }}>
              <div className="ruby-field">
                <label>Tu móvil (WhatsApp)</label>
                <input className="ruby-input" value={s.digestPhone} onChange={(e) => set("digestPhone", e.target.value)} placeholder="+34 600 00 00 00" />
              </div>
              <div className="ruby-field">
                <label>Hora de envío</label>
                <input className="ruby-input" type="number" min={0} max={23} value={s.digestHour} onChange={(e) => set("digestHour", Number(e.target.value))} />
              </div>
              <div className="ruby-field">
                <label>Recordatorios de cita (horas antes, separadas por coma)</label>
                <input className="ruby-input" placeholder="24 (o 24,2 para dos avisos)" value={s.reminderHours} onChange={(e) => set("reminderHours", e.target.value)} />
              </div>
            </div>
          )}
          <Toggle on={s.weeklyReportEnabled} onClick={() => set("weeklyReportEnabled", !s.weeklyReportEnabled)} label="Informe semanal" desc={`Cada lunes por la mañana: conversaciones que atendió ${botName}, citas que cerró, huecos recuperados y facturación de la semana. Llega por correo (y por Telegram si lo tienes vinculado).`} />
          <Toggle on={s.reviewEnabled} onClick={() => set("reviewEnabled", !s.reviewEnabled)} label="Pedir reseña en Google" desc={`Hora y media después de una cita completada, ${botName} da las gracias al cliente y le deja el enlace para valorarte. Como mucho una vez cada 3 meses por cliente.`} />
          {s.reviewEnabled && (
            <div className="ruby-field" style={{ paddingLeft: 4 }}>
              <label>Enlace de tu ficha de Google para dejar reseña</label>
              <input className="ruby-input" value={s.reviewUrl} onChange={(e) => set("reviewUrl", e.target.value)} placeholder="https://g.page/r/…/review" maxLength={300} />
            </div>
          )}
          <Toggle on={s.loyaltyEnabled} onClick={() => set("loyaltyEnabled", !s.loyaltyEnabled)} label="Fidelidad por sellos" desc={`Cada visita completada suma un sello. Al llenar la tarjeta, premio. ${botName} se lo recuerda al cliente por WhatsApp.`} />
          {s.loyaltyEnabled && (
            <div className="ruby-grid ruby-grid-2" style={{ gap: 10, paddingLeft: 4 }}>
              <div className="ruby-field">
                <label>Visitas para el premio</label>
                <input className="ruby-input" type="number" min={2} max={50} value={s.loyaltyTarget} onChange={(e) => set("loyaltyTarget", Number(e.target.value))} />
              </div>
              <div className="ruby-field">
                <label>El premio</label>
                <input className="ruby-input" value={s.loyaltyReward} onChange={(e) => set("loyaltyReward", e.target.value)} placeholder={sector.key === "barberia" ? "Ej. Corte gratis" : "Ej. 10 % de descuento"} maxLength={120} />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="ruby-card" style={{ display: tab === "recepcionista" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Tu recepcionista</h2>
            <p className="ruby-card-sub">Dale nombre, personalidad y reglas. Es la voz de tu negocio en WhatsApp.</p>
          </div>
        </div>
        <div className="ruby-form-2col">
          <div className="ruby-field">
            <label>Su nombre</label>
            <input className="ruby-input" maxLength={30} placeholder="Nombre del asistente" value={s.botName} onChange={(e) => set("botName", e.target.value)} />
          </div>
          <div className="ruby-field">
            <label>Tono</label>
            <select className="ruby-input" value={s.botTone} onChange={(e) => set("botTone", e.target.value)}>
              <option value="cercano">Cercano (tuteo, emojis)</option>
              <option value="formal">Formal (de usted, sobrio)</option>
              <option value="neutro">Neutro (directo, eficiente)</option>
            </select>
          </div>
        </div>
        <div className="ruby-field" style={{ marginTop: 12 }}>
          <label>Saludo (vacío = estándar) — puedes usar {"{nombre}"} y {"{negocio}"}</label>
          <textarea className="ruby-input" rows={2} maxLength={600} placeholder={'¡Hola {nombre}! Soy ' + (s.botName || "tu asistente") + ', de {negocio}. ¿Te reservo cita?'} value={s.botGreeting} onChange={(e) => set("botGreeting", e.target.value)} />
        </div>
        <div className="ruby-field" style={{ marginTop: 12 }}>
          <label>Instrucciones para tu recepcionista (las sigue en cada conversación)</label>
          <textarea className="ruby-input" rows={4} maxLength={2000} placeholder={"Ej.: Si preguntan por tintes, di que solo los hace Marco. Recomienda venir 5 min antes. Los sábados no damos citas nuevas después de las 13:00…"} value={s.botPersona} onChange={(e) => set("botPersona", e.target.value)} />
        </div>
        <div style={{ marginTop: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: "var(--fg-0)" }}>Horario de atención del WhatsApp (vacío = 24 h)</label>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            {["D","L","M","X","J","V","S"].map((dName, d) => {
              const sched = (() => { try { return JSON.parse(s.botSchedule || "[]") as { d: number; de: string; a: string }[]; } catch { return []; } })();
              const slot = sched.find((x) => x.d === d);
              const upd = (on: boolean, de = "09:00", a = "20:00") => {
                const rest = sched.filter((x) => x.d !== d);
                set("botSchedule", JSON.stringify(on ? [...rest, { d, de, a }].sort((x, y) => x.d - y.d) : rest));
              };
              return (
                <div key={d} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button type="button" className={`ruby-btn ruby-btn-sm ${slot ? "ruby-btn-secondary" : "ruby-btn-ghost"}`} style={{ width: 44, justifyContent: "center" }} onClick={() => upd(!slot)}>{dName}</button>
                  {slot && (
                    <>
                      <input className="ruby-input" type="time" style={{ maxWidth: 120 }} value={slot.de} onChange={(e) => upd(true, e.target.value, slot.a)} aria-label={`Apertura ${dName}`} />
                      <span style={{ color: "var(--fg-2)" }}>a</span>
                      <input className="ruby-input" type="time" style={{ maxWidth: 120 }} value={slot.a} onChange={(e) => upd(true, slot.de, e.target.value)} aria-label={`Cierre ${dName}`} />
                    </>
                  )}
                  {!slot && <span style={{ fontSize: 12.5, color: "var(--fg-3)" }}>sin atención</span>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="ruby-field" style={{ marginTop: 12 }}>
          <label>Mensaje fuera de horario (vacío = estándar)</label>
          <input className="ruby-input" maxLength={400} placeholder="Ahora estamos cerrados — te contesto en cuanto abramos 🙌" value={s.botClosedMessage} onChange={(e) => set("botClosedMessage", e.target.value)} />
        </div>
        <div className="ruby-form-2col" style={{ marginTop: 12 }}>
          <div className="ruby-field">
            <label>Antelación mínima para reservar</label>
            <select className="ruby-input" value={String(s.bookingMinLeadMin)} onChange={(e) => set("bookingMinLeadMin", Number(e.target.value))}>
              <option value="0">Sin margen</option>
              <option value="30">30 minutos</option>
              <option value="60">1 hora</option>
              <option value="120">2 horas</option>
              <option value="240">4 horas</option>
            </select>
          </div>
          <div className="ruby-field">
            <label>Cancelar por WhatsApp hasta…</label>
            <select className="ruby-input" value={String(s.cancelWindowHours)} onChange={(e) => set("cancelWindowHours", Number(e.target.value))}>
              <option value="0">Siempre se puede</option>
              <option value="2">2 h antes</option>
              <option value="4">4 h antes</option>
              <option value="12">12 h antes</option>
              <option value="24">24 h antes</option>
            </select>
          </div>
          <div className="ruby-field">
            <label>La oferta de un hueco libre vale…</label>
            <select className="ruby-input" value={String(s.offerTtlMin)} onChange={(e) => set("offerTtlMin", Number(e.target.value))}>
              <option value="15">15 minutos</option>
              <option value="30">30 minutos</option>
              <option value="60">1 hora</option>
            </select>
          </div>
        </div>
      </section>

      <section className="ruby-card" style={{ display: tab === "telegram" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Avisos por Telegram</h2>
            <p className="ruby-card-sub">Cita nueva, cancelación y resumen del día, directos a tu móvil. Y /status para saber cómo va el día.</p>
          </div>
        </div>
        <TelegramCard linked={initial.telegramLinked} />
      </section>

      <div style={{ display: tab === "cuenta" ? undefined : "none" }}>
        {cuenta}
      </div>

      <div className={`ruby-settings-savebar st-savebar ${dirty ? "is-dirty" : ""} ${saved ? "is-saved" : ""}`} style={{ display: tab === "telegram" || tab === "cuenta" ? "none" : undefined }}>
        <span className="st-save-msg" role="status">
          {saved ? (
            <span className="st-save-ok"><Icon name="check" size={14} stroke={2.4} /> Guardado</span>
          ) : dirty ? (
            "Tienes cambios sin guardar"
          ) : (
            "Todo guardado"
          )}
        </span>
        <button className="ruby-btn ruby-btn-primary" onClick={save} disabled={pending || !dirty}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
      </div>
    </div>
  );
}

function TelegramCard({ linked: linkedInitial }: { linked: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  const [linked, setLinked] = useState(linkedInitial);

  // Mientras se muestra el enlace, detectar la vinculación SOLA (sin botones raros)
  useEffect(() => {
    if (!link || linked) return;
    let vivo = true;
    const timer = setInterval(async () => {
      const r = await checkTelegramLinked().catch(() => ({ linked: false }));
      if (vivo && r.linked) {
        setLinked(true); setLink(null);
        toast("✅ Telegram vinculado — te llegará un mensaje del bot", { kind: "success" });
        router.refresh();
      }
    }, 3000);
    const stop = setTimeout(() => clearInterval(timer), 180_000);
    return () => { vivo = false; clearInterval(timer); clearTimeout(stop); };
  }, [link, linked, router, toast]);

  if (!linked && !link) {
    return (
      <button type="button" className="ruby-btn ruby-btn-secondary" disabled={pending}
        onClick={() => start(async () => { const r = await generateTelegramLink(); if (r.ok && r.link) setLink(r.link); else toast(r.error || "No se pudo", { kind: "error" }); })}>
        {pending ? "Preparando…" : "Vincular mi Telegram"}
      </button>
    );
  }
  if (link) {
    return (
      <div className="ruby-muted-note">
        <p style={{ margin: "0 0 8px" }}>Abre este enlace en tu móvil y pulsa <b>Start</b> — lo detecto yo solo:</p>
        <a className="ruby-btn ruby-btn-primary" href={link} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>Abrir Telegram →</a>
        <p style={{ margin: "10px 0 0", fontSize: 12, color: "var(--fg-2)" }}>Esperando la vinculación… (si no ocurre en 3 min, vuelve a pulsar «Vincular»)</p>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
      <span className="ruby-badge ruby-badge-success">Vinculado ✓</span>
      <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" disabled={pending}
        onClick={() => start(async () => { const r = await testTenantTelegram(); toast(r.ok ? "Aviso de prueba enviado — mira Telegram" : r.error || "No se pudo", { kind: r.ok ? "success" : "error" }); })}>
        Probar aviso
      </button>
      <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" disabled={pending}
        onClick={() => start(async () => { await unlinkTelegram(); toast("Telegram desvinculado", { kind: "info" }); router.refresh(); })}>
        Desvincular
      </button>
    </div>
  );
}
