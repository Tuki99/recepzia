"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { importLeadsAction } from "@/app/admin/leads/import/actions";
import type { ImportResult } from "@/lib/leads/import";

export default function LeadImportForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [withCopy, setWithCopy] = useState(false);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result || ""));
    r.readAsText(file);
  };

  const submit = () =>
    start(async () => {
      setError(null);
      setResult(null);
      const res = await importLeadsAction(text, withCopy);
      if (!res.ok) { setError(res.error || "Error desconocido"); return; }
      setResult(res.result || null);
      router.refresh();
    });

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="ruby-field">
        <label htmlFor="leads-text">Pega aquí los leads (JSON o CSV)</label>
        <textarea
          id="leads-text"
          className="ruby-input"
          style={{ minHeight: 180, fontFamily: "var(--font-mono, monospace)", fontSize: 13 }}
          placeholder='[{"businessName":"Barbería X","vertical":"barberia","zone":"Centro","phone":"+34 6...","hasOnlineBooking":false,"igActive":true,"googleReviews":120,"googleRating":4.6}]'
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <label className="ruby-btn ruby-btn-secondary" style={{ cursor: "pointer" }}>
          <Icon name="plus" size={14} /> Subir archivo (.json/.csv)
          <input type="file" accept=".json,.csv,.txt" style={{ display: "none" }} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
          <input type="checkbox" checked={withCopy} onChange={(e) => setWithCopy(e.target.checked)} />
          Generar copy con IA al importar <span style={{ fontSize: 12, color: "var(--fg-2)" }}>(usa OpenAI · más lento)</span>
        </label>
      </div>

      <div>
        <button type="button" className="ruby-btn ruby-btn-primary" disabled={pending || !text.trim()} onClick={submit}>
          {pending ? "Importando…" : "Importar leads"}
        </button>
      </div>

      {error && (
        <div className="ruby-auth-error"><Icon name="x" size={15} stroke={2.2} /> {error}</div>
      )}
      {result && (
        <div className="ruby-card" style={{ padding: 14, background: "var(--success-soft, var(--bg-2))" }}>
          <b>Importación completada</b>
          <div style={{ fontSize: 14, marginTop: 6 }}>
            {result.created} nuevos · {result.updated} actualizados · {result.skipped} descartados (descalificados/sin nombre) · {result.copied} con copy
          </div>
          {result.errors.length > 0 && (
            <details style={{ marginTop: 8, fontSize: 13 }}>
              <summary>{result.errors.length} avisos</summary>
              <ul>{result.errors.slice(0, 20).map((e, i) => <li key={i}>{e}</li>)}</ul>
            </details>
          )}
          <a href="/admin/leads" className="ruby-btn ruby-btn-secondary" style={{ marginTop: 10 }}>Ver leads</a>
        </div>
      )}
    </div>
  );
}
