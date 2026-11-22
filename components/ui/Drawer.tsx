"use client";

// Ruby — panel lateral deslizante. Cierre con Esc, clic en overlay y botón.
import * as React from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui";
import { useFocusTrap } from "@/components/ui/useFocusTrap";

export default function Drawer({
  open,
  onClose,
  title,
  eyebrow,
  width = 560,
  actions,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  eyebrow?: React.ReactNode;
  width?: number;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = React.useState(false);
  const panelRef = React.useRef<HTMLElement>(null);
  const titleId = React.useId();
  React.useEffect(() => setMounted(true), []);
  useFocusTrap(mounted && open, panelRef);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="ruby-drawer-overlay" onClick={onClose}>
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="ruby-drawer"
        style={{ width: `min(${width}px, 96vw)` }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="ruby-drawer-head">
          <div style={{ minWidth: 0 }}>
            {eyebrow && <div className="ruby-drawer-eyebrow">{eyebrow}</div>}
            {title && <div id={titleId} className="ruby-drawer-title">{title}</div>}
          </div>
          <div className="ruby-drawer-head-actions">
            {actions}
            <button type="button" className="ruby-icon-btn" aria-label="Cerrar" onClick={onClose}>
              <Icon name="x" size={18} stroke={2.2} />
            </button>
          </div>
        </header>
        <div className="ruby-drawer-body">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}
