"use client";
// "¿Has olvidado tu contraseña?" — solo puede enviar enlaces a accesos con email.
import { useState, useTransition } from "react";
import Link from "next/link";
import { RubyMark, Icon } from "@/components/ui";
import { requestPasswordRecovery } from "./actions";

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  return (
    <main className="ruby-auth">
      <div className="ruby-auth-card">
        <div className="ruby-auth-brand">
          <div className="ruby-brand-mark"><RubyMark size={34} /></div>
          <div className="ruby-auth-word">Recepzia<span className="ruby-dot">.</span></div>
          <div className="ruby-auth-tag">Recuperar acceso</div>
        </div>
        {sent ? (
          <>
            <p style={{ fontSize: 14, color: "var(--fg-1)", textAlign: "center" }}>
              Si <strong>{email}</strong> tiene cuenta en Recepzia, en un par de minutos recibirá un enlace para
              restablecer la contraseña. Vale 30 minutos y un solo uso. Revisa también el spam.
            </p>
            <p style={{ textAlign: "center", marginTop: 12 }}>
              <Link href="/login" className="ruby-linklike">← Volver al login</Link>
            </p>
          </>
        ) : (
          <>
            <p style={{ fontSize: 13.5, color: "var(--fg-1)", textAlign: "center", marginBottom: 14 }}>
              Si tu acceso es un email, escríbelo y te enviaremos un enlace para crear una contraseña nueva. Si usas un nombre de usuario, pide al dueño que cambie tu clave desde el equipo.
            </p>
            <div className="ruby-field">
              <label htmlFor="rec-email">Email de recuperación</label>
              <input id="rec-email" className="ruby-input" type="email" autoComplete="email" placeholder="tu@barberia.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button
              className="ruby-btn ruby-btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
              disabled={pending || !email.trim()}
              onClick={() => start(async () => { await requestPasswordRecovery(email); setSent(true); })}
            >
              <Icon name="mail" size={15} /> {pending ? "Enviando…" : "Enviarme el enlace"}
            </button>
            <p style={{ textAlign: "center", marginTop: 12 }}>
              <Link href="/login" className="ruby-linklike">← Volver al login</Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
