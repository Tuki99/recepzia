"use client";
import { useBotName } from "@/components/BotName";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { updateTenantWhatsApp } from "@/app/actions/manage";

interface Initial {
  waDisplayPhone: string;
  waPhoneNumberId: string;
  waVerifyToken: string;
  hasToken: boolean;
  hasSecret: boolean;
  waConnected: boolean;
  waDriver: string;
}

function Copy({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { navigator.clipboard?.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      <Icon name={done ? "check" : "book"} size={13} /> {done ? "Copiado" : "Copiar"}
    </button>
  );
}

/** `technical`: solo el administrador de Recepzia ve y edita las credenciales
 * de Meta (webhook, tokens). El dueño ve el estado y a quién avisar: la
 * conexión se la dejamos montada en la puesta en marcha. */
export default function WhatsAppConnect({ initial, webhookUrl, technical }: { initial: Initial; webhookUrl: string; technical: boolean }) {
  if (!technical) return <WhatsAppStatus connected={initial.waConnected} phone={initial.waDisplayPhone} />;
  return <WhatsAppConnectAdmin initial={initial} webhookUrl={webhookUrl} />;
}

function WhatsAppStatus({ connected, phone }: { connected: boolean; phone: string }) {
  const botName = useBotName();
  return (
    <section className="ruby-card">
      <div className="ruby-card-head" style={{ marginBottom: connected ? 0 : undefined }}>
        <div className="ruby-card-head-side">
          <div style={{ width: 40, height: 40, borderRadius: 11, background: connected ? "var(--success-soft)" : "var(--bg-2)", color: connected ? "var(--success)" : "var(--fg-2)", display: "grid", placeItems: "center" }}>
            <Icon name="whatsapp" size={20} />
          </div>
          <div>
            <h2 className="ruby-card-title">WhatsApp de tu negocio</h2>
            <p className="ruby-card-sub">{connected ? `Conectado · ${phone || "tu número"} · ${botName} está atendiendo` : `Aún sin conectar — ${botName} todavía no recibe mensajes reales`}</p>
          </div>
        </div>
        <span className={`ruby-badge ${connected ? "ruby-badge-success" : "ruby-badge-muted"} ruby-badge-sm`}>{connected ? "Conectado" : "Pendiente"}</span>
      </div>
      {!connected && (
        <div className="ruby-quick-tip" style={{ margin: 0 }}>
          <Icon name="gem" size={14} />
          <span>Te lo dejamos conectado nosotros en la puesta en marcha, con la API oficial de WhatsApp. ¿Ya tienes número para tu negocio? Escríbenos a <strong>hola@recepzia.com</strong> o al <strong>611 43 91 61</strong>.</span>
        </div>
      )}
    </section>
  );
}

function WhatsAppConnectAdmin({ initial, webhookUrl }: { initial: Initial; webhookUrl: string }) {
  const botName = useBotName();
  const router = useRouter();
  const [open, setOpen] = useState(!initial.waConnected);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // --- Meta ---
  const [f, setF] = useState({ waDisplayPhone: initial.waDisplayPhone, waPhoneNumberId: initial.waPhoneNumberId, waVerifyToken: initial.waVerifyToken, waAccessToken: "", waAppSecret: "" });
  const setM = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const saveMeta = () => start(async () => {
    setMsg(null);
    const res = await updateTenantWhatsApp({ ...f, waDriver: "meta" });
    setMsg({ ok: !!res.ok, text: res.connected ? "Guardado. Número conectado ✅" : "Guardado." });
    setF((p) => ({ ...p, waAccessToken: "", waAppSecret: "" }));
    router.refresh();
  });
  const testMeta = () => start(async () => {
    setMsg(null);
    const res = await (await fetch("/api/wa/test", { method: "POST" })).json();
    setMsg({ ok: !!res.ok, text: res.ok ? `Conexión OK · ${res.name || ""} ${res.number || ""}` : `Error: ${res.error}` });
  });

  const connected = initial.waConnected;

  return (
    <section className="ruby-card">
      <div className="ruby-card-head">
        <div className="ruby-card-head-side">
          <div style={{ width: 40, height: 40, borderRadius: 11, background: connected ? "var(--success-soft)" : "var(--bg-2)", color: connected ? "var(--success)" : "var(--fg-2)", display: "grid", placeItems: "center" }}>
            <Icon name="whatsapp" size={20} />
          </div>
          <div>
            <h2 className="ruby-card-title">Conectar WhatsApp</h2>
            <p className="ruby-card-sub">{connected ? `Conectado · ${initial.waDisplayPhone || "número"}` : `Sin conectar — ${botName} aún no recibe mensajes reales`}</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className={`ruby-badge ${connected ? "ruby-badge-success" : "ruby-badge-muted"} ruby-badge-sm`}>{connected ? "Conectado" : "Pendiente"}</span>
          <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen((o) => !o)}><Icon name={open ? "chevronD" : "chevronR"} size={14} /> {open ? "Ocultar" : "Configurar"}</button>
        </div>
      </div>

      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <p className="ruby-muted-note" style={{ margin: 0 }}>Conexión oficial de WhatsApp Business (Meta). Te la dejamos montada en la puesta en marcha.</p>

          {(
            <>
              <div style={{ background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
                <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--fg-2)", fontWeight: 600, marginBottom: 10 }}>1 · Pega esto en el webhook de Meta</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 8 }}>
                  <span className="ruby-muted-note" style={{ minWidth: 110 }}>URL de callback</span>
                  <code style={{ flex: 1, minWidth: 200, fontSize: 12.5, color: "var(--fg-0)", background: "var(--bg-1)", padding: "8px 10px", borderRadius: 8, overflowX: "auto" }}>{webhookUrl}</code>
                  <Copy value={webhookUrl} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <span className="ruby-muted-note" style={{ minWidth: 110 }}>Verify token</span>
                  <code style={{ flex: 1, minWidth: 200, fontSize: 12.5, color: "var(--fg-0)", background: "var(--bg-1)", padding: "8px 10px", borderRadius: 8 }}>{f.waVerifyToken || initial.waVerifyToken}</code>
                  <Copy value={f.waVerifyToken || initial.waVerifyToken} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--fg-2)", fontWeight: 600, marginBottom: 10 }}>2 · Credenciales de tu número (de Meta)</div>
                <div className="ruby-form-2col">
                  <div className="ruby-field"><label>Número visible</label><input className="ruby-input" value={f.waDisplayPhone} onChange={(e) => setM("waDisplayPhone", e.target.value)} placeholder="+34 600 00 00 00" /></div>
                  <div className="ruby-field"><label>Phone Number ID</label><input className="ruby-input" value={f.waPhoneNumberId} onChange={(e) => setM("waPhoneNumberId", e.target.value)} placeholder="1234567890" /></div>
                  <div className="ruby-field"><label>Access Token {initial.hasToken && <span className="ruby-gold">· guardado</span>}</label><input className="ruby-input" type="password" value={f.waAccessToken} onChange={(e) => setM("waAccessToken", e.target.value)} placeholder={initial.hasToken ? "•••• (vacío = sin cambios)" : "EAAG…"} /></div>
                  <div className="ruby-field"><label>App Secret {initial.hasSecret && <span className="ruby-gold">· guardado</span>}</label><input className="ruby-input" type="password" value={f.waAppSecret} onChange={(e) => setM("waAppSecret", e.target.value)} placeholder={initial.hasSecret ? "•••• (vacío = sin cambios)" : "firma"} /></div>
                  <div className="ruby-field"><label>Verify Token</label><input className="ruby-input" value={f.waVerifyToken} onChange={(e) => setM("waVerifyToken", e.target.value)} placeholder="ruby-verify-…" /></div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="ruby-btn ruby-btn-primary" onClick={saveMeta} disabled={pending}>{pending ? "Guardando…" : "Guardar credenciales"}</button>
                <button className="ruby-btn ruby-btn-secondary" onClick={testMeta} disabled={pending}>Probar conexión con Meta</button>
              </div>
            </>
          )}

          {msg && (
            <div className={msg.ok ? "ruby-quick-tip" : "ruby-auth-error"} style={{ margin: 0 }}>
              <Icon name={msg.ok ? "check" : "x"} size={14} /> <span>{msg.text}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
