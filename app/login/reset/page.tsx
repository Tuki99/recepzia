"use client";
// Destino del enlace de recuperación: fija la contraseña nueva.
import { useState, useTransition, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { RubyMark, Icon } from "@/components/ui";
import { performPasswordRecovery } from "../recuperar/actions";

function ResetInner() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const submit = () => {
    setError(null);
    if (next !== next2) { setError("Las contraseñas no coinciden"); return; }
    start(async () => {
      const res = await performPasswordRecovery(token, next);
      if (!res.ok) { setError(res.error); return; }
      setDone(true);
    });
  };

  return (
    <main className="ruby-auth">
      <div className="ruby-auth-card">
        <div className="ruby-auth-brand">
          <div className="ruby-brand-mark"><RubyMark size={34} /></div>
          <div className="ruby-auth-word">Recepzia<span className="ruby-dot">.</span></div>
          <div className="ruby-auth-tag">Nueva contraseña</div>
        </div>
        {done ? (
          <>
            <p style={{ fontSize: 14, color: "var(--fg-1)", textAlign: "center" }}>
              Contraseña cambiada ✓ — ya puedes entrar con ella.
            </p>
            <p style={{ textAlign: "center", marginTop: 12 }}>
              <Link href="/login" className="ruby-btn ruby-btn-primary">Ir al login</Link>
            </p>
          </>
        ) : !token ? (
          <p style={{ fontSize: 13.5, color: "var(--fg-1)", textAlign: "center" }}>
            Falta el enlace de recuperación. <Link href="/login/recuperar" className="ruby-linklike">Pide uno nuevo</Link>.
          </p>
        ) : (
          <>
            <div className="ruby-field">
              <label htmlFor="rs-n1">Nueva contraseña (mínimo 10)</label>
              <input id="rs-n1" className="ruby-input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <div className="ruby-field" style={{ marginTop: 8 }}>
              <label htmlFor="rs-n2">Repítela</label>
              <input id="rs-n2" className="ruby-input" type="password" autoComplete="new-password" value={next2} onChange={(e) => setNext2(e.target.value)} />
            </div>
            {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}
            <button
              className="ruby-btn ruby-btn-primary"
              style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
              disabled={pending || next.length < 10 || !next2}
              onClick={submit}
            >
              <Icon name="check" size={15} /> {pending ? "Guardando…" : "Guardar contraseña"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}

export default function ResetPage() {
  return <Suspense fallback={null}><ResetInner /></Suspense>;
}
