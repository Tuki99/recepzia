"use client";
// Card "Tu cuenta": cambio de contraseña del propio usuario. Al confirmarse,
// TODAS sus sesiones quedan revocadas (también esta) → salida a /login.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { changeMyPassword } from "@/app/actions/account";

export default function ChangePasswordForm() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const submit = () => {
    setError(null);
    if (next !== next2) { setError("La nueva contraseña no coincide en los dos campos"); return; }
    start(async () => {
      const res = await changeMyPassword(current, next);
      if (!res.ok) { setError(res.error); return; }
      setDone(true);
      setTimeout(() => router.push("/login"), 2500);
    });
  };

  if (done) {
    return (
      <section className="ruby-card" style={{ borderColor: "var(--border-gold)" }}>
        <h2 className="ruby-card-title">Contraseña cambiada ✓</h2>
        <p style={{ fontSize: 13.5, color: "var(--fg-1)" }}>
          Por seguridad se han cerrado todas tus sesiones. Te llevamos al login para entrar con la nueva…
        </p>
      </section>
    );
  }

  return (
    <section className="ruby-card">
      <div className="ruby-card-head">
        <div>
          <h2 className="ruby-card-title">Tu cuenta</h2>
          <p className="ruby-card-sub">Cambia tu contraseña (mínimo 10 caracteres)</p>
        </div>
      </div>
      <div className="ruby-form-2col">
        <div className="ruby-field">
          <label>Contraseña actual</label>
          <input className="ruby-input" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div />
        <div className="ruby-field">
          <label>Nueva contraseña</label>
          <input className="ruby-input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <div className="ruby-field">
          <label>Repite la nueva</label>
          <input className="ruby-input" type="password" autoComplete="new-password" value={next2} onChange={(e) => setNext2(e.target.value)} />
        </div>
      </div>
      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}
      <div style={{ marginTop: 12 }}>
        <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending || !current || next.length < 10 || !next2}>
          <Icon name="check" size={15} /> {pending ? "Cambiando…" : "Cambiar contraseña"}
        </button>
      </div>
      <p style={{ fontSize: 12, color: "var(--fg-2)", marginTop: 8 }}>
        Al cambiarla se cierran todas tus sesiones abiertas y entrarás de nuevo con la nueva.
      </p>
    </section>
  );
}
