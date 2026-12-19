"use client";
import { useBotName, useSector } from "@/components/BotName";

import { useState, useRef, useEffect } from "react";
import { Icon } from "@/components/ui";
import { useConfirm } from "@/components/ui/feedback";

interface Msg {
  direction: "in" | "out";
  body: string;
}

// Renderiza *negrita* estilo WhatsApp
function renderBody(body: string) {
  const parts = body.split(/(\*[^*\n]+\*)/g);
  return parts.map((p, i) =>
    p.startsWith("*") && p.endsWith("*") ? <b key={i}>{p.slice(1, -1)}</b> : <span key={i}>{p}</span>
  );
}

const chipsFor = (sectorKey: string) => [
  "Hola",
  sectorKey === "barberia" ? "Quiero un corte" : "Quiero una cita",
  "¿Qué precios tenéis?",
  "Mis citas",
  "Cancelar mi cita",
];

const DEFAULT_PHONE = "+34600111222";

export interface SimPersona { label: string; phone: string }

/** `personas`: a quién puede "hacerse pasar" el simulador. Por defecto, un
 * cliente nuevo; la página añade a quien está en lista de espera, para enseñar
 * en una demo cómo le llega la oferta cuando otro cliente cancela. */
export default function Simulator({ shopName, personas = [] }: { shopName: string; personas?: SimPersona[] }) {
  const options = personas.length ? personas : [{ label: "Cliente nuevo (prueba)", phone: DEFAULT_PHONE }];
  const [PHONE, setPhone] = useState(options[0].phone);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const botName = useBotName();
  const sector = useSector();
  const CHIPS = chipsFor(sector.key);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);

  const scroll = () => {
    requestAnimationFrame(() => {
      if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
    });
  };

  useEffect(() => {
    setLoaded(false);
    setMsgs([]);
    fetch(`/api/sim?phone=${encodeURIComponent(PHONE)}`)
      .then((r) => r.json())
      .then((d) => {
        setMsgs(d.messages?.map((m: { direction: "in" | "out"; body: string }) => ({ direction: m.direction, body: m.body })) ?? []);
        setLoaded(true);
        scroll();
      })
      .catch(() => setLoaded(true));
  }, [PHONE]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || typing) return;
    setInput("");
    setMsgs((m) => [...m, { direction: "in", body: t }]);
    scroll();
    setTyping(true);
    try {
      const res = await fetch("/api/sim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: PHONE, text: t }),
      });
      const data = await res.json();
      const replies: string[] = data.replies ?? [];
      // Muestra las respuestas con un pequeño retardo para simular escritura
      for (const r of replies) {
        await new Promise((res) => setTimeout(res, 550));
        setMsgs((m) => [...m, { direction: "out", body: r }]);
        scroll();
      }
    } finally {
      setTyping(false);
      scroll();
    }
  }

  const confirm = useConfirm();
  const confirmReset = async () => {
    const ok = await confirm({
      title: "¿Reiniciar la conversación?",
      message: "Se borra esta conversación de prueba del simulador (tu WhatsApp real no se toca).",
      confirmLabel: "Reiniciar",
    });
    if (ok) await reset();
  };

  async function reset() {
    await fetch("/api/sim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: PHONE, reset: true }),
    });
    setMsgs([]);
  }

  return (
    <div className="ruby-sim-grid">
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {options.length > 1 && (
        <div className="ruby-field" style={{ margin: 0 }}>
          <label htmlFor="sim-persona">Hablar como…</label>
          <select id="sim-persona" className="ruby-input" value={PHONE} disabled={typing} onChange={(e) => setPhone(e.target.value)}>
            {options.map((o) => <option key={o.phone} value={o.phone}>{o.label}</option>)}
          </select>
        </div>
      )}
      <div className="ruby-phone">
        <div className="ruby-phone-notch" />
        <div className="ruby-phone-screen">
          <div className="ruby-wa-head">
            <div className="ruby-wa-av">{botName.charAt(0).toUpperCase()}</div>
            <div style={{ flex: 1 }}>
              <div className="ruby-wa-name">{botName} · {shopName}</div>
              <div className="ruby-wa-status">{typing ? "escribiendo…" : "en línea"}</div>
            </div>
            <button className="ruby-icon-btn" title="Reiniciar conversación" aria-label="Reiniciar conversación" onClick={confirmReset} style={{ color: "#e9edef" }}>
              <Icon name="refresh" size={18} />
            </button>
          </div>
          <div className="ruby-wa-chat" ref={chatRef}>
            {loaded && msgs.length === 0 && (
              <div style={{ textAlign: "center", color: "#8696a0", fontSize: 12, marginTop: 20 }}>
                Escribe a {botName} como si fueras un cliente 👇
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`ruby-wa-msg ${m.direction === "in" ? "ruby-wa-out" : "ruby-wa-in"}`}>
                {renderBody(m.body)}
              </div>
            ))}
            {typing && (
              <div className="ruby-wa-typing">
                <span></span>
                <span></span>
                <span></span>
              </div>
            )}
          </div>
          <div className="ruby-wa-bar">
            <input
              className="ruby-wa-input"
              placeholder="Escribe un mensaje…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
            />
            <button type="button" className="ruby-wa-send" aria-label="Enviar mensaje de prueba" onClick={() => send(input)} disabled={typing || !input.trim()}>
              <Icon name="send" size={18} />
            </button>
          </div>
        </div>
      </div>
      </div>

      <div className="ruby-sim-side">
        <div className="ruby-card">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Prueba a {botName} en vivo</h2>
              <p className="ruby-card-sub">Conversa como lo haría un cliente. Reserva de verdad en tu agenda.</p>
            </div>
          </div>
          <div className="ruby-sim-chips">
            {CHIPS.map((c) => (
              <button key={c} className="ruby-sim-chip" onClick={() => send(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="ruby-quick-tip" style={{ marginTop: 16 }}>
            <Icon name="gem" size={14} />
            <span>
              Las citas que cierres aquí aparecen en <strong>Reservas</strong> y en la <strong>Agenda</strong>. Es el mismo motor que atiende tu WhatsApp real.
            </span>
          </div>
        </div>

        <div className="ruby-card">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Cómo funciona</h2>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              ["chat", "Entiende lenguaje natural", "Tus clientes escriben como siempre; nada de menús de botones."],
              ["calendar", "Agenda sola", "Comprueba huecos reales de tu equipo y crea la cita confirmada."],
              ["sparkle", "Recupera cancelaciones", "Cuando se cae una cita, ofrece el hueco al de la lista de espera. Pruébalo: cancela como un cliente y luego habla como el primero de la lista."],
            ].map(([ic, t, d]) => (
              <div key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, background: "var(--ruby-soft)", color: "var(--ruby)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <Icon name={ic} size={17} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--fg-0)" }}>{t}</div>
                  <div style={{ fontSize: 12, color: "var(--fg-2)", marginTop: 2 }}>{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
