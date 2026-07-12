"use client";

// Ruby — menú desplegable de acciones. Se posiciona junto al disparador (fixed),
// cierra al hacer clic fuera, Esc o al elegir una opción.
import * as React from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui";

export interface MenuItem {
  label: string;
  icon?: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

export default function DropdownMenu({
  items,
  trigger,
  ariaLabel = "Acciones",
  align = "end",
}: {
  items: MenuItem[];
  trigger?: React.ReactNode;
  ariaLabel?: string;
  align?: "start" | "end";
}) {
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const menuItems = () =>
    menuRef.current ? Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')) : [];

  React.useEffect(() => {
    if (open) menuItems()[0]?.focus();
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = menuItems();
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
  };

  const place = React.useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = 220;
    const left = align === "end" ? Math.max(8, r.right - width) : r.left;
    setPos({ top: r.bottom + 6, left: Math.min(left, window.innerWidth - width - 8) });
  }, [align]);

  const toggle = () => {
    if (!open) place();
    setOpen((o) => !o);
  };

  React.useEffect(() => {
    if (!open) return;
    const onDoc = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onScroll = () => setOpen(false);
    window.addEventListener("click", onDoc);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("click", onDoc);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open]);

  const visible = items.filter((i) => !i.hidden);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="ruby-icon-btn"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
      >
        {trigger || <Icon name="dots" size={18} />}
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          className="ruby-menu"
          role="menu"
          style={{ top: pos.top, left: pos.left }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={onMenuKey}
        >
          {visible.map((it, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              className={`ruby-menu-item ${it.danger ? "is-danger" : ""}`}
              disabled={it.disabled}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.icon && <Icon name={it.icon} size={15} />}
              <span>{it.label}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
