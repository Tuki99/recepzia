"use client";

import { useState, useRef, useEffect } from "react";
import { Icon, RubyMark } from "@/components/ui";

type Provider = "openai" | "ollama" | "anthropic";
interface ProviderInfo { id: Provider; label: string; ready: boolean }

interface Msg {
  role: "user" | "assistant";
  content: string;
  usedTools?: string[];
  provider?: string;
  degraded?: boolean;
}

const TOOL_LABEL: Record<string, string> = {
  get_overview: "resumen", get_revenue: "ingresos", get_agenda: "agenda", query_bookings: "citas",
  get_barber_stats: "barberos", find_clients: "clientes", get_waitlist_and_recovery: "lista de espera",
  list_conversations: "conversaciones", get_conversation: "chat",
  create_booking: "✍️ agendó", cancel_booking: "✍️ canceló", reschedule_booking: "✍️ reprogramó",
};

function render(body: string) {
  return body.split("\n").map((line, i) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    return (
      <span key={i} style={{ display: "block" }}>
        {parts.map((p, j) => (p.startsWith("*") && p.endsWith("*") ? <b key={j}>{p.slice(1, -1)}</b> : <span key={j}>{p}</span>))}
      </span>
    );
  });
}

export default function AssistantChat({
  shopName, providers, defaultProvider, anyReady, canAct,
}: {
  shopName: string;
  providers: ProviderInfo[];
  defaultProvider: Provider;
  anyReady: boolean;
  canAct: boolean;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<Provider>(defaultProvider);
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<unknown>(null);

  const scroll = () => requestAnimationFrame(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; });
  useEffect(() => { scroll(); }, [msgs, loading]);

  useEffect(() => {
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (SR) setVoiceOk(true);
  }, []);

  const SUGERENCIAS = canAct
    ? ["¿Cómo va el día de hoy?", "Agenda corte para Carlos mañana a las 17:00 con Jhon", "¿Cuánto he facturado esta semana?", "¿Quién falta más a las citas?", "Lee el chat del último cliente", "¿Qué barbero está más libre el viernes?"]
    : ["¿Cómo va el día de hoy?", "¿Cuánto he facturado esta semana?", "¿Qué barbero está más libre mañana?", "Mis 5 mejores clientes"];

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    setInput("");
    const history = msgs.map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, history, provider }),
      });
      const data = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: data.answer || "Sin respuesta.", usedTools: data.usedTools, provider: data.provider, degraded: data.degraded }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Error de conexión. Inténtalo de nuevo." }]);
    } finally {
      setLoading(false);
    }
  }

  function toggleVoice() {
    if (!voiceOk) return;
    if (listening) {
      (recRef.current as { stop: () => void } | null)?.stop();
      return;
    }
    const SR = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new (SR as new () => {
      lang: string; interimResults: boolean; continuous: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void; onerror: () => void; start: () => void; stop: () => void;
    })();
    rec.lang = "es-ES";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setInput(t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <div className="ruby-ai">
      <div className="ruby-ai-head">
        <span className="ruby-ai-head-label">Motor de IA</span>
        <select className="ruby-ai-select" value={provider} onChange={(ev) => setProvider(ev.target.value as Provider)}>
          {providers.map((p) => (
            <option key={p.id} value={p.id}>{p.label}{p.ready ? "" : " · sin clave"}</option>
          ))}
        </select>
        {canAct && <span className="ruby-badge ruby-badge-gold ruby-badge-sm"><Icon name="bolt" size={10} /> Puede agendar</span>}
      </div>

      <div className="ruby-ai-chat" ref={chatRef}>
        {msgs.length === 0 && (
          <div className="ruby-ai-welcome">
            <div className="ruby-ai-welcome-mark"><RubyMark size={40} /></div>
            <h3>Pregúntame o dame órdenes sobre {shopName}</h3>
            <p>Leo tus datos en vivo: agenda, ingresos, clientes, barberos, lista de espera y conversaciones.{canAct ? " Y puedo agendar, cancelar o reprogramar citas si me lo pides." : ""}</p>
            {!anyReady && (
              <div className="ruby-ai-nokey">
                <Icon name="bolt" size={14} /> No hay ningún motor de IA con clave configurada. Te doy un resumen automático; añade tu clave (OpenAI) o arranca Ollama para chatear.
              </div>
            )}
          </div>
        )}

        {msgs.map((m, i) => (
          <div key={i} className={`ruby-ai-msg ruby-ai-${m.role}`}>
            {m.role === "assistant" && <div className="ruby-ai-avatar"><Icon name="sparkle" size={16} /></div>}
            <div className="ruby-ai-bubble">
              {render(m.content)}
              {m.usedTools && m.usedTools.length > 0 && (
                <div className="ruby-ai-tools">
                  <Icon name="eye" size={11} />
                  {m.usedTools.map((t, k) => <span key={k} className="ruby-ai-tool">{TOOL_LABEL[t] || t}</span>)}
                  {m.provider && <span className="ruby-ai-tool" style={{ marginLeft: "auto" }}>{m.provider}</span>}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="ruby-ai-msg ruby-ai-assistant">
            <div className="ruby-ai-avatar"><Icon name="sparkle" size={16} /></div>
            <div className="ruby-ai-bubble">
              <div className="ruby-wa-typing" style={{ background: "transparent", padding: 0 }}><span></span><span></span><span></span></div>
            </div>
          </div>
        )}
      </div>

      {msgs.length === 0 && (
        <div className="ruby-ai-suggest">
          {SUGERENCIAS.map((s) => <button key={s} className="ruby-sim-chip" onClick={() => send(s)}>{s}</button>)}
        </div>
      )}

      <div className="ruby-ai-bar">
        {voiceOk && (
          <button className={`ruby-ai-mic ${listening ? "is-on" : ""}`} onClick={toggleVoice} title="Hablar" disabled={loading}>
            <Icon name={listening ? "pause" : "phone"} size={16} />
          </button>
        )}
        <input
          className="ruby-ai-input"
          placeholder={listening ? "Escuchando…" : "Escribe o di tu pregunta…"}
          value={input}
          onChange={(ev) => setInput(ev.target.value)}
          onKeyDown={(ev) => ev.key === "Enter" && send(input)}
          disabled={loading}
        />
        <button className="ruby-btn ruby-btn-primary" onClick={() => send(input)} disabled={loading || !input.trim()}>
          <Icon name="send" size={16} />
        </button>
      </div>
    </div>
  );
}
