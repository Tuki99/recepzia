"use client";

import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/app/login/actions";
import { Icon, RubyMark } from "@/components/ui";

const DEMOS = [
  { email: "admin@recepzia.com", label: "Admin", sub: "Orquestador", icon: "shield" },
  { email: "dueno@klasse.com", label: "Klasse", sub: "Propietario", icon: "scissors" },
  { email: "dueno@faderoom.com", label: "Fade Room", sub: "Propietario", icon: "scissors" },
  { email: "jhon@klasse.com", label: "Barbero", sub: "Jhon", icon: "razor" },
];

export default function LoginForm({ next, showDemos }: { next: string; showDemos: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="ruby-auth-card">
      <div className="ruby-auth-brand">
        <div className="ruby-auth-mark"><RubyMark size={36} /></div>
        <div style={{ textAlign: "center" }}>
          <div className="ruby-auth-word">Recepzia<span className="ruby-dot">.</span></div>
          <div className="ruby-auth-tag">Gestión inteligente</div>
        </div>
      </div>
      <p className="ruby-auth-sub">Accede al panel de tu negocio</p>

      {state.error && (
        <div className="ruby-auth-error">
          <Icon name="x" size={15} stroke={2.2} />
          {state.error}
        </div>
      )}

      <input type="hidden" name="next" value={next} />
      <div className="ruby-field">
        <label htmlFor="identity">Usuario o email</label>
        <input id="identity" name="identity" type="text" required autoComplete="username" autoCapitalize="none" spellCheck="false" className="ruby-input" placeholder="israel o tu@barberia.com" value={identity} onChange={(e) => setIdentity(e.target.value)} aria-describedby="identity-help" />
        <p id="identity-help" className="ruby-field-help">Usa el nombre de usuario o email que creó el dueño.</p>
      </div>
      <div className="ruby-field">
        <label htmlFor="password">Contraseña</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="ruby-input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>

      <button type="submit" className="ruby-btn ruby-btn-primary ruby-auth-submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
        {!pending && <Icon name="arrowRight" size={16} stroke={2} />}
      </button>

      <p style={{ textAlign: "center", marginTop: 10, fontSize: 12.5 }}>
        <a href="/login/recuperar" className="ruby-linklike">¿Has olvidado tu contraseña?</a>
      </p>

      {showDemos && process.env.NODE_ENV !== "production" && (
        <div className="ruby-auth-demos">
          <div className="ruby-auth-demos-l">Probar como… (solo en desarrollo)</div>
          <div className="ruby-demo-grid">
            {DEMOS.map((d) => (
              <button key={d.email} type="button" className="ruby-demo-btn" onClick={() => { setIdentity(d.email); setPassword(process.env.NEXT_PUBLIC_DEMO_PASSWORD || ""); }}>
                <Icon name={d.icon} size={16} />
                <span><b>{d.label}</b><span>{d.sub}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="ruby-auth-foot">Una recepcionista de <b>Recepzia</b></p>
    </form>
  );
}
