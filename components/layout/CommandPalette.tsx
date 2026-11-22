"use client";
// Buscador global ⌘K: clientes, citas, servicios y navegación en un salto.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";

interface Hit { group: string; label: string; sub?: string; href: string }

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Atajo global ⌘K / Ctrl+K (y Escape para cerrar)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !open
                 && !(document.activeElement instanceof HTMLInputElement)
                 && !(document.activeElement instanceof HTMLTextAreaElement)
                 && !(document.activeElement instanceof HTMLSelectElement)
                 && !(document.activeElement as HTMLElement | null)?.isContentEditable) {
        router.push("/dashboard/bookings/new");
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, open]);

  // El Shell puede abrirla con un evento (clic en el buscador del topbar)
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener("ruby:open-search", openIt);
    return () => window.removeEventListener("ruby:open-search", openIt);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else { setQ(""); setHits([]); setActive(0); }
  }, [open]);

  const search = useCallback((term: string) => {
    setQ(term);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (term.trim().length < 2) { setHits([]); return; }
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
        const data = await res.json();
        setHits(data.hits || []);
        setActive(0);
      } catch { /* red caída: sin resultados */ }
    }, 200);
  }, []);

  const go = (hit: Hit) => {
    setOpen(false);
    router.push(hit.href);
  };

  if (!open) return null;

  let lastGroup = "";
  return (
    <div className="ruby-cmdk-overlay" onClick={() => setOpen(false)}>
      <div className="ruby-cmdk" role="dialog" aria-modal="true" aria-label="Buscador global" onClick={(e) => e.stopPropagation()}>
        <div className="ruby-cmdk-inputrow">
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            className="ruby-cmdk-input"
            placeholder="Cliente, teléfono, servicio o página…"
            value={q}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === "Enter" && hits[active]) go(hits[active]);
            }}
            aria-label="Buscar"
          />
          <kbd className="ruby-cmdk-kbd">esc</kbd>
        </div>
        <div className="ruby-cmdk-results">
          {q.trim().length >= 2 && hits.length === 0 && (
            <div className="ruby-cmdk-empty">Nada por aquí — prueba con un nombre, teléfono o página.</div>
          )}
          {hits.map((h, i) => {
            const showGroup = h.group !== lastGroup;
            lastGroup = h.group;
            return (
              <div key={`${h.href}-${i}`}>
                {showGroup && <div className="ruby-cmdk-group">{h.group}</div>}
                <button
                  className={`ruby-cmdk-item ${i === active ? "is-active" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(h)}
                >
                  <span className="ruby-cmdk-label">{h.label}</span>
                  {h.sub && <span className="ruby-cmdk-sub">{h.sub}</span>}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
