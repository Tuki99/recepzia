"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { startTotpSetup, confirmTotpSetup, disableTotp } from "./actions";

export default function TwoFactorSetup({ enabledAt, account }: { enabledAt: string | null; account: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const grouped = setup?.secret.match(/.{1,4}/g)?.join(" ") ?? "";

  if (enabledAt && !done) {
    return (
      <section className="ruby-card sg-card">
        <div className="sg-status is-on"><Icon name="shield" size={20} /> <span><strong>Verificación en dos pasos activada</strong> desde el {enabledAt}.</span></div>
        <p className="sg-p">Para entrar te pediremos la contraseña y el código de 6 cifras de tu app de autenticación.</p>
        <details className="sg-off">
          <summary>Desactivarla</summary>
          <form className="sg-form" onSubmit={(e) => { e.preventDefault(); start(async () => { setError(null); const r = await disableTotp(code); if (!r.ok) setError(r.error ?? "No se pudo"); else { setCode(""); router.refresh(); } }); }}>
            <label htmlFor="sg-off-code">Código actual de la app</label>
            <input id="sg-off-code" className="ruby-input sg-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            {error && <p className="sg-err" role="alert">{error}</p>}
            <button className="ruby-btn ruby-btn-secondary" disabled={pending || code.length !== 6}>Desactivar</button>
          </form>
        </details>
      </section>
    );
  }

  if (done) {
    return (
      <section className="ruby-card sg-card">
        <div className="sg-status is-on"><Icon name="check" size={20} /> <strong>¡Activada!</strong></div>
        <p className="sg-p">Desde ahora, al entrar te pediremos también el código de la app. Si un día pierdes el móvil, se puede desactivar desde el servidor (está explicado en el manual de despliegue).</p>
      </section>
    );
  }

  return (
    <section className="ruby-card sg-card">
      <div className="sg-status"><Icon name="shield" size={20} /> <span><strong>Sin activar.</strong> Ahora mismo basta la contraseña para entrar.</span></div>
      {!setup ? (
        <>
          <ol className="sg-steps">
            <li>Instala en tu móvil una app de autenticación (Google Authenticator, Microsoft Authenticator o la de tu gestor de contraseñas).</li>
            <li>Pulsa «Empezar» y añade la cuenta en la app.</li>
            <li>Escribe aquí el código de 6 cifras que te muestre.</li>
          </ol>
          <button className="ruby-btn ruby-btn-primary" disabled={pending} onClick={() => start(async () => { setError(null); const r = await startTotpSetup(); if (r.ok) setSetup({ secret: r.secret, uri: r.uri }); else setError(r.error); })}>
            {pending ? "Preparando…" : "Empezar"}
          </button>
          {error && <p className="sg-err" role="alert">{error}</p>}
        </>
      ) : (
        <>
          <div className="sg-box">
            <p className="sg-p"><strong>En el móvil:</strong> pulsa este botón y se abrirá tu app de autenticación con la cuenta lista.</p>
            <a href={setup.uri} className="ruby-btn ruby-btn-secondary sg-open">Abrir en la app de autenticación</a>
            <p className="sg-p"><strong>O a mano:</strong> en la app, «Añadir cuenta» → «Introducir clave de configuración», cuenta <b>Recepzia ({account})</b>, tipo «Basada en tiempo», y esta clave:</p>
            <code className="sg-secret" aria-label="Clave de configuración">{grouped}</code>
          </div>
          <form className="sg-form" onSubmit={(e) => { e.preventDefault(); start(async () => { setError(null); const r = await confirmTotpSetup(code); if (!r.ok) setError(r.error ?? "No se pudo"); else setDone(true); }); }}>
            <label htmlFor="sg-code">Código de 6 cifras que muestra la app</label>
            <input id="sg-code" className="ruby-input sg-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
            {error && <p className="sg-err" role="alert">{error}</p>}
            <button className="ruby-btn ruby-btn-primary" disabled={pending || code.length !== 6}>{pending ? "Comprobando…" : "Activar"}</button>
          </form>
        </>
      )}
    </section>
  );
}
