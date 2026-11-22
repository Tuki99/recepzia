"use client";

import { useState, useRef, useEffect } from "react";
import { Icon } from "@/components/ui";
import { useConfirm } from "@/components/ui/feedback";

interface Msg {
  direction: "in" | "out";
  body: string;
}

// Renderiza *negrita* estilo WhatsApp
function renderBody(body: string) {
  const parts = body.split(/(\*[^*]+\*)/g);
  return parts.map((p, i) =>
    p.startsWith("*") && p.endsWith("*") ? <b key={i}>{p.slice(1, -1)}</b> : <span key={i}>{p}</span>
  );
}

const CHIPS = [
  "Hola",
  "Quiero un corte",
  "¿Qué precios tenéis?",
  "Mis citas",
  "Cancelar mi cita",
];

const PHONE = "+34600111222";

export default function Simulator({ shopName }: { shopName: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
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
    fetch(`/api/sim?phone=${encodeURIComponent(PHONE)}`)
      .then((r) => r.json())
      .then((d) => {
        setMsgs(d.messages?.map((m: { direction: "in" | "out"; body: string }) => ({ direction: m.direction, body: m.body })) ?? []);
        setLoaded(true);
        scroll();
      })
      .catch(() => setLoaded(true));
  }, []);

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
      <div className="ruby-phone">
        <div className="ruby-phone-notch" />
        <div className="ruby-phone-screen">
          <div className="ruby-wa-head">
            <div className="ruby-wa-av">R</div>
            <div style={{ flex: 1 }}>
              <div className="ruby-wa-name">Ruby · {shopName}</div>
              <div className="ruby-wa-status">{typing ? "escribiendo…" : "en línea"}</div>
            </div>
            <button className="ruby-icon-btn" title="Reiniciar conversación" aria-label="Reiniciar conversación" onClick={confirmReset} style={{ color: "#e9edef" }}>
              <Icon name="refresh" size={18} />
            </button>
          </div>
          <div className="ruby-wa-chat" ref={chatRef}>
            {loaded && msgs.length === 0 && (
              <div style={{ textAlign: "center", color: "#8696a0", fontSize: 12, marginTop: 20 }}>
                Escribe a Ruby como si fueras un cliente 👇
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

      <div className="ruby-sim-side">
        <div className="ruby-card">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Prueba a Ruby en vivo</h2>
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
              ["chat", "Entiende lenguaje natural", "Reglas + IA (Claude). Si no hay clave, funciona igual con el motor de reglas."],
              ["calendar", "Agenda sola", "Comprueba huecos reales del barbero y crea la cita confirmada."],
              ["sparkle", "Recupera cancelaciones", "Cuando se cae una cita, ofrece el hueco al de la lista de espera."],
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
