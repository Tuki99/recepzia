"use client";

import { useEffect } from "react";
import { Icon, RubyMark } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="ruby-auth">
      <div className="ruby-auth-card" style={{ textAlign: "center" }}>
        <div className="ruby-auth-brand"><div className="ruby-auth-mark"><RubyMark size={36} /></div></div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, margin: "6px 0", color: "var(--fg-0)" }}>Algo se ha torcido</h1>
        <p style={{ color: "var(--fg-2)", fontSize: 14, marginBottom: 20 }}>
          Ha ocurrido un error inesperado. Puedes reintentar; si persiste, avísanos.
        </p>
        {error.digest && <p style={{ fontSize: 11, color: "var(--fg-3)", marginBottom: 16 }}>ref: {error.digest}</p>}
        <button onClick={reset} className="ruby-btn ruby-btn-primary" style={{ width: "100%", justifyContent: "center" }}>
          <Icon name="refresh" size={16} /> Reintentar
        </button>
      </div>
    </main>
  );
}
