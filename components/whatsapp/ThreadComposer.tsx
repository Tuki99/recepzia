"use client";
import { useBotName } from "@/components/BotName";
// Composer del chat manual: la vía de respuesta humana cuando el bot está
// pausado (el número vive en la Cloud API, la app normal de WhatsApp no sirve).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendManualMessage, toggleBotPause } from "@/app/actions/manage";
import { Icon } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";

export default function ThreadComposer({ conversationId, botPaused }: { conversationId: string; botPaused: boolean }) {
  const [text, setText] = useState("");
  const botName = useBotName();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  const send = () => {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    startTransition(async () => {
      const res = await sendManualMessage(conversationId, body);
      if (!res.ok) { setError(res.error || "No se pudo enviar"); return; }
      setText("");
      router.refresh();
    });
  };

  const togglePause = () => {
    startTransition(async () => {
      await toggleBotPause(conversationId);
      toast(botPaused ? "Bot reactivado en este chat" : "Bot en pausa — el cliente habla contigo", { kind: "info" });
      router.refresh();
    });
  };

  return (
    <div className="ruby-composer">
      {error && (
        <div className="ruby-composer-error">
          <Icon name="x" size={13} /> {error}
        </div>
      )}
      <div className="ruby-composer-row">
        <textarea
          className="ruby-input"
          rows={2}
          placeholder={botPaused ? "Responde como el negocio…" : "Escribe como el negocio…"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          disabled={pending}
        />
        <button className="ruby-btn ruby-btn-primary" onClick={send} disabled={pending || !text.trim()} aria-label="Enviar mensaje">
          <Icon name="send" size={15} /> <span className="ruby-composer-send-text">Enviar</span>
        </button>
      </div>
      <div className="ruby-composer-foot">
        <span className="ruby-composer-hint">
          {botPaused ? "🤚 Bot en pausa: el cliente habla contigo" : `🤖 ${botName} responde automáticamente en este chat`}
        </span>
        <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={togglePause} disabled={pending}>
          {botPaused ? "▶ Reactivar bot" : "⏸ Pausar bot y atender yo"}
        </button>
      </div>
    </div>
  );
}
