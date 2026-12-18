"use client";

import { useActionState, useEffect, useState } from "react";
import { loginAction, verifyCodeAction, type LoginState } from "@/app/login/actions";
import { Icon, RubyMark } from "@/components/ui";
import { NEUTRAL_BRAND, type HostBrand } from "@/lib/host-brand";

const DEMOS = [
  { email: "admin@recepzia.com", label: "Admin", sub: "Orquestador", icon: "shield" },
  { email: "dueno@klasse.com", label: "Klasse", sub: "Propietario", icon: "scissors" },
  { email: "dueno@faderoom.com", label: "Fade Room", sub: "Propietario", icon: "scissors" },
  { email: "jhon@klasse.com", label: "Barbero", sub: "Jhon", icon: "razor" },
];

/** Segundo paso (código de la app). Se monta de nuevo en cada intento de contraseña. */
function CodeStep({ onExpired }: { onExpired: (msg: string) => void }) {
  const [codeState, codeAction, codePending] = useActionState<LoginState, FormData>(verifyCodeAction, {});
  const [code, setCode] = useState("");
  useEffect(() => {
    if (codeState.error && !codeState.needCode) onExpired(codeState.error);
  }, [codeState, onExpired]);
  return (
    <form action={codeAction} className="ruby-auth-card">
      <div className="ruby-auth-brand">
        <div className="ruby-auth-mark"><RubyMark size={36} /></div>
        <div style={{ textAlign: "center" }}>
          <div className="ruby-auth-word">Recepzia<span className="ruby-dot">.</span></div>
          <div className="ruby-auth-tag">Verificación en dos pasos</div>
        </div>
      </div>
      <p className="ruby-auth-sub">Escribe el código de 6 cifras de tu app de autenticación.</p>
      {codeState.error && codeState.needCode && (
        <div className="ruby-auth-error" role="alert"><Icon name="x" size={15} stroke={2.2} />{codeState.error}</div>
      )}
      <div className="ruby-field">
        <label htmlFor="code">Código</label>
        <input id="code" name="code" className="ruby-input ruby-auth-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
      </div>
      <button type="submit" className="ruby-btn ruby-btn-primary ruby-auth-submit" disabled={codePending || code.length !== 6}>
        {codePending ? "Comprobando…" : "Entrar"}
      </button>
      <p className="ruby-auth-foot">¿Sin el móvil? Escribe a soporte para recuperar el acceso.</p>
    </form>
  );
}

export default function LoginForm({ next, showDemos, brand = NEUTRAL_BRAND }: { next: string; showDemos: boolean; brand?: HostBrand }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  // Intento cuyo pase caducó: se vuelve a la contraseña con el aviso.
  const [expired, setExpired] = useState<{ n?: number; msg: string } | null>(null);

  if (state.needCode && expired?.n !== state.n) {
    return <CodeStep key={state.n} onExpired={(msg) => setExpired({ n: state.n, msg })} />;
  }
  const shownError = expired?.n === state.n && expired ? expired.msg : state.error;

  return (
    <form action={formAction} className="ruby-auth-card">
      <div className="ruby-auth-brand">
        <div className="ruby-auth-mark"><RubyMark size={36} /></div>
        <div style={{ textAlign: "center" }}>
          <div className="ruby-auth-word">{brand.assistantName}<span className="ruby-dot">.</span></div>
          <div className="ruby-auth-tag">{brand.vertical ? `Recepcionista de ${brand.sectorLabel.toLowerCase()}` : "Gestión inteligente"}</div>
        </div>
      </div>
      <p className="ruby-auth-sub">Accede al panel de tu negocio</p>

      {shownError && (
        <div className="ruby-auth-error" role="alert">
          <Icon name="x" size={15} stroke={2.2} />
          {shownError}
        </div>
      )}

      <input type="hidden" name="next" value={next} />
      <div className="ruby-field">
        <label htmlFor="identity">Usuario o email</label>
        <input id="identity" name="identity" type="text" required autoComplete="username" autoCapitalize="none" spellCheck="false" className="ruby-input" placeholder="usuario o tu@negocio.com" value={identity} onChange={(e) => setIdentity(e.target.value)} aria-describedby="identity-help" />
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
