"use client";

import { useState, useEffect, useRef, useTransition } from "react";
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

export default function WhatsAppConnect({ initial, webhookUrl }: { initial: Initial; webhookUrl: string }) {
  const router = useRouter();
  const [driver, setDriver] = useState(initial.waDriver === "baileys" ? "baileys" : "meta");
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

  // --- Baileys (QR) ---
  const [bstatus, setBstatus] = useState(initial.waDriver === "baileys" && initial.waConnected ? "connected" : "disconnected");
  const [qr, setQr] = useState<string | null>(null);
  const polling = useRef(false);

  async function bcall(action: string) {
    const r = await fetch("/api/wa/baileys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    return r.json();
  }
  const polls = useRef(0);
  async function pollOnce() {
    const s = await bcall("status");
    setBstatus(s.status); setQr(s.qr);
    if (s.status === "connected") { polling.current = false; router.refresh(); return; }
    // si tras unos intentos sigue desconectado, el handshake falló
    if (s.status === "disconnected" && ++polls.current > 2) {
      polling.current = false;
      setMsg({ ok: false, text: "No se pudo conectar por QR. La librería no oficial es inestable; inténtalo de nuevo o usa Meta." });
    }
  }
  useEffect(() => {
    if (driver !== "baileys" || !polling.current) return;
    const id = setInterval(() => { if (polling.current) pollOnce(); else clearInterval(id); }, 2500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driver, bstatus]);

  const connectBaileys = () => start(async () => {
    setMsg(null);
    const s = await bcall("connect");
    setBstatus(s.status); setQr(s.qr);
    polling.current = true;
    pollOnce();
  });
  const logoutBaileys = () => start(async () => {
    await bcall("logout"); setBstatus("disconnected"); setQr(null); polling.current = false; router.refresh();
  });

  const switchDriver = (d: string) => start(async () => {
    setDriver(d); setMsg(null);
    await updateTenantWhatsApp({ waDriver: d });
    router.refresh();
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
            <p className="ruby-card-sub">{connected ? `Conectado · ${initial.waDisplayPhone || "número"}` : "Sin conectar — Ruby aún no recibe mensajes reales"}</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span className={`ruby-badge ${connected ? "ruby-badge-success" : "ruby-badge-muted"} ruby-badge-sm`}>{connected ? "Conectado" : "Pendiente"}</span>
          <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={() => setOpen((o) => !o)}><Icon name={open ? "chevronD" : "chevronR"} size={14} /> {open ? "Ocultar" : "Configurar"}</button>
        </div>
      </div>

      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Selector de método */}
          <div className="ruby-segmented" style={{ alignSelf: "flex-start" }}>
            <button className={driver === "meta" ? "is-active" : ""} onClick={() => switchDriver("meta")}>Meta Cloud API (oficial)</button>
            <button className={driver === "baileys" ? "is-active" : ""} onClick={() => switchDriver("baileys")}>WhatsApp directo (QR)</button>
          </div>

          {driver === "meta" ? (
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
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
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
          ) : (
            <>
              <div className="ruby-auth-error" style={{ margin: 0 }}>
                <Icon name="shield" size={15} />
                <span><strong>Método no oficial.</strong> Conecta como tu propia cuenta de WhatsApp. Va contra los términos de WhatsApp y hay riesgo de baneo del número. Úsalo bajo tu responsabilidad (recomendado solo para validar un piloto).</span>
              </div>

              {bstatus === "connected" ? (
                <div className="ruby-quick-tip" style={{ margin: 0 }}>
                  <Icon name="check" size={15} /> <span>WhatsApp <strong>conectado por QR</strong>. Ruby ya responde con tu número. Para probarlo, escribe al número desde otro móvil o usa el simulador.</span>
                </div>
              ) : bstatus === "qr" && qr ? (
                <div style={{ textAlign: "center" }}>
                  <p className="ruby-muted-note" style={{ marginBottom: 12 }}>En tu móvil: WhatsApp → <strong>Dispositivos vinculados</strong> → <strong>Vincular un dispositivo</strong> → escanea:</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt="QR de WhatsApp" width={240} height={240} style={{ borderRadius: 12, background: "#fff", padding: 8 }} />
                  <p className="ruby-muted-note" style={{ marginTop: 10 }}>Esperando a que escanees…</p>
                </div>
              ) : (
                <div>
                  <p className="ruby-muted-note" style={{ marginBottom: 12 }}>Pulsa para generar el QR. Lo escaneas con el WhatsApp del número de la barbería y Ruby queda vinculado como dispositivo.</p>
                  <button className="ruby-btn ruby-btn-primary" onClick={connectBaileys} disabled={pending}>
                    <Icon name="whatsapp" size={16} /> {bstatus === "connecting" ? "Generando QR…" : "Conectar escaneando QR"}
                  </button>
                </div>
              )}

              {bstatus === "connected" && (
                <button className="ruby-btn ruby-btn-secondary" style={{ alignSelf: "flex-start" }} onClick={logoutBaileys} disabled={pending}>Desconectar</button>
              )}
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
