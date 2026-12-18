"use client";
import { useBotName } from "@/components/BotName";
// Campana de notificaciones del topbar: dropdown con los últimos eventos del
// negocio (citas por WhatsApp, huecos recuperados, escaladas a humano…) y
// badge de no-vistos. Abrirla marca todo como visto.
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { markNotificationsSeen } from "@/app/actions/manage";
import type { NotificationItem } from "@/lib/notifications";

function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}

export default function NotificationsBell({ items, unseenCount }: { items: NotificationItem[]; unseenCount: number }) {
  const [open, setOpen] = useState(false);
  const botName = useBotName();
  const [, startTransition] = useTransition();
  const boxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && unseenCount > 0) {
      startTransition(async () => { await markNotificationsSeen(); router.refresh(); });
    }
  };

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <button className="ruby-icon-btn" title="Notificaciones" aria-label={`Notificaciones${unseenCount ? ` (${unseenCount} nuevas)` : ""}`} onClick={toggle}>
        <Icon name="bell" size={18} />
        {unseenCount > 0 && (
          <span
            style={{
              position: "absolute", top: -3, right: -3, minWidth: 16, height: 16, borderRadius: 999,
              background: "var(--danger)", color: "var(--action-on)", fontSize: 10, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px",
              boxShadow: "0 0 0 2px var(--bg-1)",
            }}
          >
            {unseenCount > 9 ? "9+" : unseenCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="ruby-bell-pop"
          style={{
            width: 340, maxWidth: "min(340px, 90vw)",
            background: "var(--bg-1)", border: "1px solid var(--line)", borderRadius: 12,
            boxShadow: "var(--shadow-pop)", overflow: "hidden",
            animation: "rubyPop .18s cubic-bezier(.2,.8,.2,1)",
          }}
        >
          <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)", fontWeight: 700, fontSize: 13 }}>
            Notificaciones
          </div>
          <div style={{ maxHeight: 380, overflowY: "auto" }}>
            {items.length === 0 && (
              <div style={{ padding: 20, fontSize: 12.5, color: "var(--fg-2)", textAlign: "center" }}>
                Nada nuevo por aquí. Cuando {botName} agende citas, recupere huecos o necesite tu ayuda, lo verás en esta campana.
              </div>
            )}
            {items.map((n) => (
              <Link
                key={n.id}
                href={n.href}
                onClick={() => setOpen(false)}
                style={{
                  display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 14px",
                  textDecoration: "none", color: "inherit", borderBottom: "1px solid var(--line)",
                  background: n.unseen ? "color-mix(in srgb, var(--gold) 7%, transparent)" : "transparent",
                }}
              >
                <span style={{ flex: "none", marginTop: 1, color: "var(--gold-text)" }}><Icon name={n.icon} size={15} /></span>
                <span style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                  {n.text}
                  <span style={{ display: "block", fontSize: 11, color: "var(--fg-3)", marginTop: 2 }}>{timeAgo(n.at)}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
