"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, RubyMark, Avatar } from "@/components/ui";
import { logoutAction } from "@/app/login/actions";
import { ROLE_LABEL, type Role } from "@/lib/constants";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  gold?: boolean;
  badge?: number;
}
export interface NavGroup {
  label: string | null;
  items: NavItem[];
}
export interface PrimaryAction {
  href: string;
  label: string;
  icon: string;
}

import NotificationsBell from "@/components/layout/NotificationsBell";
import CommandPalette from "@/components/layout/CommandPalette";
import type { NotificationItem } from "@/lib/notifications";

interface ShellProps {
  shopName: string;
  user: { name: string; email: string; role: Role; hue?: number };
  nav: NavGroup[];
  mobileTabs: NavItem[];
  notifications?: { items: NotificationItem[]; unseenCount: number };
  /** La campana representa eventos globales del negocio; no se muestra sin ese permiso. */
  showNotifications?: boolean;
  tz?: string;
  primaryAction?: PrimaryAction;
  children: React.ReactNode;
}

export default function Shell({ shopName, user, nav, mobileTabs, notifications, showNotifications = true, tz = "Europe/Madrid", primaryAction, children }: ShellProps) {
  const pathname = usePathname();
  const [mOpen, setMOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) =>
    href === "/dashboard" || href === "/admin" ? pathname === href : pathname.startsWith(href);
  const currentItem = nav
    .flatMap((group) => group.items)
    .filter((item) => isActive(item.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const action = primaryAction ?? { href: "/dashboard/bookings/new", label: "Nueva reserva", icon: "plus" };

  // El menú móvil se cierra con Escape (mismo criterio que drawer/modal).
  useEffect(() => {
    if (!mOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mOpen]);

  useEffect(() => {
    if (mOpen) menuRef.current?.focus();
  }, [mOpen]);

  // Fecha en la TZ del negocio: servidor (UTC) y cliente formatean el mismo
  // instante con la misma zona → sin mismatch de hidratación a medianoche.
  const raw = new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const dateStr = raw.charAt(0).toUpperCase() + raw.slice(1);

  return (
    <div className="ruby-app">
      {/* ---------- Sidebar (desktop) ---------- */}
      <aside className="ruby-sidebar ruby-desktop-only">
        <div className="ruby-sidebar-brand">
          <div className="ruby-brand-mark">
            <RubyMark size={30} />
          </div>
          <div className="ruby-brand-name">
            <div className="ruby-brand-wordmark">Recepzia<span className="ruby-dot">.</span></div>
            <div className="ruby-brand-tag">{shopName}</div>
          </div>
        </div>

        <nav className="ruby-sidebar-nav">
          {nav.map((g, gi) => (
            <div key={gi} className="ruby-nav-group">
              {g.label && (
                <div className="ruby-nav-label">
                  <span>{g.label}</span>
                  <span className="ruby-nav-hairline" />
                </div>
              )}
              {g.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`ruby-nav-item ${active ? "is-active" : ""} ${item.gold ? "is-gold" : ""}`}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                  >
                    <Icon name={item.icon} size={18} stroke={1.7} />
                    <span className="ruby-nav-text">{item.label}</span>
                    {item.badge ? <span className="ruby-nav-pill">{item.badge}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="ruby-sidebar-foot">
          <div className="ruby-user">
            <Avatar name={user.name} hue={18} size={34} />
            <div className="ruby-user-meta">
              <div className="ruby-user-name">{user.name}</div>
              <div className="ruby-user-role">{ROLE_LABEL[user.role]}</div>
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="ruby-collapse-btn" style={{ width: "100%" }}>
              <Icon name="logout" size={14} />
              <span>Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="ruby-main">
        {/* ---------- Topbar (desktop) ---------- */}
        <header className="ruby-topbar ruby-desktop-only">
          <button
            type="button"
            className="ruby-topbar-search"
            onClick={() => window.dispatchEvent(new Event("ruby:open-search"))}
            aria-label="Buscar (Ctrl+K)"
          >
            <Icon name="search" size={16} className="ruby-topbar-search-icon" />
            <span className="ruby-topbar-search-hint">Buscar cliente, reserva o servicio…</span>
            <kbd className="ruby-topbar-kbd">⌘K</kbd>
          </button>
          <div className="ruby-topbar-actions">
            <div className="ruby-topbar-date">{dateStr}</div>
            {showNotifications && <NotificationsBell items={notifications?.items ?? []} unseenCount={notifications?.unseenCount ?? 0} />}
            <Link href={action.href} className="ruby-btn ruby-btn-primary">
              <Icon name={action.icon} size={16} />
              {action.label}
            </Link>
          </div>
        </header>

        {/* ---------- Mobile top bar ---------- */}
        <header className="ruby-mtopbar">
          <div className="ruby-mtopbar-l">
            <div className="ruby-brand-mark ruby-brand-mark-sm">
              <RubyMark size={22} />
            </div>
            <div className="ruby-mtopbar-copy">
              <div className="ruby-mtopbar-title" title={shopName}>{shopName}</div>
              <div className="ruby-mtopbar-context">{currentItem?.label || "Panel"}</div>
            </div>
          </div>
          <div className="ruby-mtopbar-r">
            <button
              className="ruby-icon-btn"
              aria-label="Buscar cliente, reserva o servicio"
              title="Buscar"
              onClick={() => window.dispatchEvent(new Event("ruby:open-search"))}
            >
              <Icon name="search" size={18} />
            </button>
            {showNotifications && <NotificationsBell items={notifications?.items ?? []} unseenCount={notifications?.unseenCount ?? 0} />}
            <Link href={action.href} className="ruby-icon-btn" aria-label={action.label} title={action.label}>
              <Icon name={action.icon} size={18} />
            </Link>
            <button
              className="ruby-icon-btn"
              onClick={() => setMOpen(!mOpen)}
              aria-label={mOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={mOpen}
            >
              <Icon name={mOpen ? "x" : "dots"} size={18} />
            </button>
          </div>
        </header>

        {mOpen && (
          <div className="ruby-msheet-overlay" onClick={() => setMOpen(false)}>
            <div ref={menuRef} className="ruby-msheet" role="dialog" aria-modal="true" aria-label="Menú completo" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
              <div className="ruby-msheet-grip" />
              {nav.map((g, gi) => (
                <div key={gi}>
                  {g.label && <div className="ruby-msheet-label">{g.label}</div>}
                  <div className="ruby-msheet-grid">
                    {g.items.map((item) => {
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`ruby-msheet-item ${active ? "is-active" : ""}`}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setMOpen(false)}
                        >
                          <Icon name={item.icon} size={20} stroke={1.6} />
                          <span>{item.label}</span>
                          {item.badge ? <span className="ruby-msheet-badge">{item.badge}</span> : null}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              <form action={logoutAction} className="ruby-msheet-foot">
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                  <Icon name="logout" size={15} /> Cerrar sesión · {user.name}
                </button>
              </form>
            </div>
          </div>
        )}

        <CommandPalette />
        <main className="ruby-content">{children}</main>

        {/* ---------- Mobile bottom tab ---------- */}
        <nav className="ruby-mtab" aria-label="Navegación">
          {mobileTabs.map((t) => {
            const active = isActive(t.href);
            return (
              <Link key={t.href} href={t.href} className={`ruby-mtab-item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
                <div className="ruby-mtab-icon-wrap">
                  <Icon name={t.icon} size={22} stroke={active ? 2 : 1.5} />
                  {t.badge ? <span className="ruby-mtab-badge">{t.badge}</span> : null}
                </div>
                <span className="ruby-mtab-label">{t.label}</span>
                {active && <span className="ruby-mtab-indicator" />}
              </Link>
            );
          })}
          <button
            type="button"
            className="ruby-mtab-item"
            onClick={() => setMOpen(true)}
            aria-label="Abrir menú completo"
            aria-expanded={mOpen}
          >
            <div className="ruby-mtab-icon-wrap">
              <Icon name="grid" size={22} stroke={1.5} />
            </div>
            <span className="ruby-mtab-label">Más</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
