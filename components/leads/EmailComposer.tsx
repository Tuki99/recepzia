"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import RichEditor from "@/components/ui/RichEditor";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { sendLeadEmail, generateLeadCopyAction } from "@/app/admin/leads/actions";
import type { LeadRow } from "@/components/leads/types";

const lbl: React.CSSProperties = { fontSize: 12, color: "var(--fg-2)", marginBottom: 5, display: "block" };

// El copy IA viene en texto plano con saltos de línea → HTML simple para el editor.
function textToHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  if (!text) return "";
  return esc(text)
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export default function EmailComposer({ lead, onSent }: { lead: LeadRow; onSent?: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [to, setTo] = React.useState(lead.email || "");
  const [subject, setSubject] = React.useState(lead.emailSubject || "");
  const [body, setBody] = React.useState(textToHtml(lead.emailBody));
  const [editorKey, setEditorKey] = React.useState(0);

  const hasCopy = !!lead.copyGeneratedAt;

  const loadFromCopy = () => {
    setSubject(lead.emailSubject || "");
    setBody(textToHtml(lead.emailBody));
    setEditorKey((k) => k + 1);
  };

  const send = () =>
    start(async () => {
      if (!to.trim()) { toast("Falta el email de destino", { kind: "warning" }); return; }
      if (!subject.trim()) { toast("Falta el asunto", { kind: "warning" }); return; }
      if (!body.replace(/<[^>]+>/g, "").trim()) { toast("El correo está vacío", { kind: "warning" }); return; }
      const ok = await confirm({
        title: "¿Enviar este correo?",
        message: `Se enviará a ${to} y quedará registrado en la actividad del lead.`,
        confirmLabel: "Enviar",
      });
      if (!ok) return;
      const res = await sendLeadEmail(lead.id, { to: to.trim(), subject: subject.trim(), bodyHtml: body });
      if (res.ok) {
        toast("Correo enviado", { kind: "success", desc: `A ${to}` });
        if (onSent) onSent(); else router.refresh();
      } else {
        toast("No se pudo enviar", { kind: "error", desc: res.error });
      }
    });

  const regen = () =>
    start(async () => {
      const res = await generateLeadCopyAction(lead.id);
      if (res.ok) { toast("Copy regenerado", { kind: "success", desc: "Recarga el borrador con «Recargar del copy»" }); router.refresh(); }
      else toast("No se pudo generar", { kind: "error", desc: res.error });
    });

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12.5, color: "var(--fg-2)" }}>
          {hasCopy ? "Borrador a partir del copy IA. Edítalo antes de enviar." : "Escribe el correo, o genera el copy con IA."}
        </span>
        <div style={{ display: "flex", gap: 8 }}>
          {hasCopy && (
            <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" disabled={pending} onClick={loadFromCopy}>
              Recargar del copy
            </button>
          )}
          <button type="button" className="ruby-btn ruby-btn-gold ruby-btn-sm" disabled={pending} onClick={regen}>
            ✨ {hasCopy ? "Regenerar copy" : "Generar copy"}
          </button>
        </div>
      </div>

      <label className="ruby-field" style={{ margin: 0 }}>
        <span style={lbl}>Para</span>
        <input className="ruby-input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="email@negocio.com" />
        {!lead.email && (
          <span style={{ fontSize: 11.5, color: "#b45309" }}>
            Este lead no tiene email guardado. Escríbelo aquí (y guárdalo en Resumen si quieres).
          </span>
        )}
      </label>

      <label className="ruby-field" style={{ margin: 0 }}>
        <span style={lbl}>Asunto</span>
        <input className="ruby-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Asunto del correo" />
      </label>

      <div>
        <span style={lbl}>Mensaje</span>
        <RichEditor key={editorKey} value={body} onChange={setBody} minHeight={200} placeholder="Escribe tu mensaje…" ariaLabel="Cuerpo del correo" />
        <p style={{ fontSize: 11.5, color: "var(--fg-3)", margin: "6px 0 0" }}>Tu firma se añade automáticamente al final del correo.</p>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button className="ruby-btn ruby-btn-primary" disabled={pending} onClick={send}>
          {pending ? "Enviando…" : "Enviar correo"}
        </button>
      </div>
    </div>
  );
}
