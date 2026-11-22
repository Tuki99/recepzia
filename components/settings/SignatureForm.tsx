"use client";

import * as React from "react";
import RichEditor from "@/components/ui/RichEditor";
import { useToast } from "@/components/ui/feedback";
import { updateUserSignature } from "@/app/admin/settings/actions";
import { sendTestEmail } from "@/app/admin/leads/actions";

export interface SignatureInitial {
  signatureHtml: string;
  senderName: string;
  senderRole: string;
  replyTo: string;
  email: string;
}

const EXAMPLE_SIGNATURE =
  `<div style="font-family:Arial,sans-serif;font-size:14px;color:#16324F;line-height:1.5">` +
  `<strong>Alberto García</strong><br>` +
  `Recepzia · Recepcionista con IA para tu WhatsApp<br>` +
  `<a href="https://recepzia.com" style="color:#16324F">recepzia.com</a> · 611 43 91 61` +
  `</div>`;

const lbl: React.CSSProperties = { fontSize: 12, color: "var(--fg-2)", marginBottom: 5, display: "block" };

export default function SignatureForm({ initial }: { initial: SignatureInitial }) {
  const toast = useToast();
  const [pending, start] = React.useTransition();
  const [sig, setSig] = React.useState(initial.signatureHtml);
  const [editorKey, setEditorKey] = React.useState(0);
  const [name, setName] = React.useState(initial.senderName);
  const [role, setRole] = React.useState(initial.senderRole);
  const [replyTo, setReplyTo] = React.useState(initial.replyTo);
  const [testTo, setTestTo] = React.useState(initial.email);

  const insertExample = () => { setSig(EXAMPLE_SIGNATURE); setEditorKey((k) => k + 1); };

  const save = () =>
    start(async () => {
      const res = await updateUserSignature({ signatureHtml: sig, senderName: name, senderRole: role, replyTo });
      if (res.ok) toast("Firma guardada", { kind: "success" });
      else toast("No se pudo guardar", { kind: "error", desc: res.error });
    });

  const test = () =>
    start(async () => {
      if (!testTo.trim()) { toast("Pon una dirección de prueba", { kind: "warning" }); return; }
      const res = await sendTestEmail(testTo.trim());
      if (res.ok) toast("Email de prueba enviado", { kind: "success", desc: `Revisa ${testTo}` });
      else toast("No se pudo enviar", { kind: "error", desc: res.error });
    });

  return (
    <div style={{ display: "grid", gap: 18, maxWidth: 760 }}>
      <section className="ruby-card" style={{ padding: 16 }}>
        <h4 className="ruby-detail-h">Datos del remitente</h4>
        <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
          <label className="ruby-field" style={{ margin: 0 }}>
            <span style={lbl}>Tu nombre (aparece como remitente)</span>
            <input className="ruby-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Alberto García" />
          </label>
          <label className="ruby-field" style={{ margin: 0 }}>
            <span style={lbl}>Cargo (opcional)</span>
            <input className="ruby-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Recepzia" />
          </label>
          <label className="ruby-field" style={{ margin: 0 }}>
            <span style={lbl}>Responder-a (opcional)</span>
            <input className="ruby-input" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} placeholder="albertogq@solunet.es" />
          </label>
        </div>
      </section>

      <section className="ruby-card" style={{ padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h4 className="ruby-detail-h" style={{ margin: 0 }}>Tu firma</h4>
          <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={insertExample}>Insertar firma de ejemplo</button>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--fg-2)", margin: "8px 0" }}>
          Se añade automáticamente al final de cada correo que envíes desde el panel.
        </p>
        <RichEditor key={editorKey} value={sig} onChange={setSig} minHeight={140} placeholder="Escribe tu firma: nombre, empresa, teléfono, web…" ariaLabel="Editor de firma" />
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: "var(--fg-2)", marginBottom: 4 }}>Vista previa:</div>
          <div className="ruby-email-preview" dangerouslySetInnerHTML={{ __html: sig || "<span style='color:#9aa3ad'>— sin firma —</span>" }} />
        </div>
      </section>

      <section className="ruby-card" style={{ padding: 16 }}>
        <h4 className="ruby-detail-h">Probar envío</h4>
        <p style={{ fontSize: 12.5, color: "var(--fg-2)", margin: "0 0 8px" }}>
          Envía un correo de prueba (con tu firma) para comprobar que llega bien. Guarda la firma antes de probar.
        </p>
        <div className="ruby-toolbar-row" style={{ gap: 8 }}>
          <input className="ruby-input" style={{ maxWidth: 320 }} value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="tu@email.com" />
          <button className="ruby-btn ruby-btn-secondary" disabled={pending} onClick={test}>Enviar prueba</button>
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button className="ruby-btn ruby-btn-primary" disabled={pending} onClick={save}>
          {pending ? "Guardando…" : "Guardar firma"}
        </button>
      </div>
    </div>
  );
}
