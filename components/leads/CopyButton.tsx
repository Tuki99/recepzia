"use client";

import { useState } from "react";
import { Icon } from "@/components/ui";

export default function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="ruby-btn ruby-btn-secondary"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard no disponible */
        }
      }}
    >
      <Icon name={done ? "check" : "send"} size={14} /> {done ? "Copiado" : label}
    </button>
  );
}
