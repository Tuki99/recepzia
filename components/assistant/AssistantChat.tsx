"use client";

import { useState, useRef, useEffect } from "react";
import { Icon } from "@/components/ui";
import { renderRichText } from "@/lib/richtext";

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
  get_my_day: "mi agenda", get_my_next_client: "próxima cita", get_my_free_slots: "mis huecos",
  get_my_services: "mis servicios", get_my_schedule: "mi horario", get_my_activity: "mi actividad",
  find_my_clients: "mis clientes", get_my_client_context: "ficha de cita",
};

export default function AssistantChat({
  shopName, providers, defaultProvider, anyReady, mode, barberName, allowProviderSelection,
}: {
  shopName: string;
  providers: ProviderInfo[];
  defaultProvider: Provider;
  anyReady: boolean;
  mode: "owner" | "barber";
  barberName?: string;
  allowProviderSelection: boolean;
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

  const SUGERENCIAS = mode === "barber"
    ? ["¿Qué tengo hoy?", "¿Quién es mi siguiente cliente?", "¿Qué huecos tengo mañana para un corte?", "¿Qué servicios realizo?", "¿Cuál es mi horario esta semana?", "Resume mi actividad esta semana"]
    : ["¿Cómo va el día de hoy?", "¿Qué huecos quedan mañana?", "¿Cuál es la ocupación de esta semana?", "¿Qué clientes tienen próxima cita?", "¿Qué servicio se reserva más este mes?", "¿Cómo está la lista de espera?"];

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
      const fallback = data.error === "barber-profile-required"
        ? "Tu acceso no está vinculado a un perfil de profesional activo. Pide al dueño que lo revise."
        : data.error === "rate-limited"
          ? "Has hecho varias consultas seguidas. Espera un minuto y vuelve a intentarlo."
          : "No he podido responder ahora mismo. Inténtalo de nuevo.";
      setMsgs((m) => [...m, { role: "assistant", content: data.answer || fallback, usedTools: data.usedTools, provider: data.provider, degraded: data.degraded }]);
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
    <section className="ruby-ai" aria-label={`${mode === "barber" ? "Asistente de jornada" : "Asistente del negocio"} de ${shopName}`}>
      <div className="ruby-ai-head">
        <div className="ruby-ai-heading">
          <span className="ruby-ai-head-label">{mode === "barber" ? "Asistente de jornada" : "Asistente del negocio"}</span>
          <span id="assistant-help" className="ruby-ai-head-help">
            {mode === "barber" ? `Solo tus datos de trabajo${barberName ? ` · ${barberName}` : ""}` : "Consulta segura · no ejecuta cambios"}
          </span>
        </div>
        {allowProviderSelection && providers.filter((p) => p.ready).length > 1 ? (
          <>
            <label className="ruby-sr-only" htmlFor="assistant-provider">Proveedor de IA</label>
            <select id="assistant-provider" className="ruby-ai-select" value={provider} onChange={(ev) => setProvider(ev.target.value as Provider)}>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.label}{p.ready ? "" : " · sin clave"}</option>
              ))}
            </select>
          </>
        ) : (
          <span className="ruby-ai-readonly"><Icon name="shield" size={12} /> Solo consulta</span>
        )}
      </div>

      <div className="ruby-ai-chat" ref={chatRef} role="log" aria-live="polite" aria-relevant="additions" aria-busy={loading}>
        {msgs.length === 0 && !anyReady && (
          <div className="ruby-ai-status" role="status">
            <Icon name="bolt" size={14} /> Configura un proveedor de IA para utilizar el asistente.
          </div>
        )}

        {msgs.map((m, i) => (
          <div key={i} className={`ruby-ai-msg ruby-ai-${m.role}`}>
            {m.role === "assistant" && <div className="ruby-ai-avatar"><Icon name="sparkle" size={16} /></div>}
            <div className="ruby-ai-bubble">
              {m.degraded && (
                <div style={{ fontSize: 11, color: "var(--warning)", display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                  <Icon name="bolt" size={11} /> Resumen automático — la IA no está disponible ahora mismo
                </div>
              )}
              {renderRichText(m.content)}
              {m.usedTools && m.usedTools.length > 0 && (
                <div className="ruby-ai-tools">
                  <Icon name="eye" size={11} />
                  {m.usedTools.map((t, k) => <span key={k} className="ruby-ai-tool">{TOOL_LABEL[t] || t}</span>)}
                  {allowProviderSelection && m.provider && <span className="ruby-ai-tool" style={{ marginLeft: "auto" }}>{m.provider}</span>}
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
        <div className="ruby-ai-suggest" aria-label="Preguntas sugeridas">
          {SUGERENCIAS.map((s) => <button type="button" key={s} className="ruby-sim-chip" onClick={() => send(s)}>{s}</button>)}
        </div>
      )}

      <div className="ruby-ai-bar">
        {voiceOk && (
          <button type="button" className={`ruby-ai-mic ${listening ? "is-on" : ""}`} onClick={toggleVoice} title={listening ? "Dejar de escuchar" : "Hablar"} aria-label={listening ? "Dejar de escuchar" : "Hablar con el asistente"} disabled={loading}>
            <Icon name={listening ? "pause" : "mic"} size={16} />
          </button>
        )}
        <input
          className="ruby-ai-input"
          placeholder={listening ? "Escuchando…" : "Escribe o di tu pregunta…"}
          aria-label="Pregunta al asistente"
          aria-describedby="assistant-help"
          value={input}
          onChange={(ev) => setInput(ev.target.value)}
          onKeyDown={(ev) => ev.key === "Enter" && send(input)}
          disabled={loading}
        />
        <button type="button" className="ruby-btn ruby-btn-primary" aria-label="Enviar mensaje al asistente" onClick={() => send(input)} disabled={loading || !input.trim()}>
          <Icon name="send" size={16} />
        </button>
      </div>
    </section>
  );
}
