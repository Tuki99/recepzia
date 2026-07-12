"use client";

import { useState } from "react";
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

interface ShellProps {
  shopName: string;
  user: { name: string; email: string; role: Role; hue?: number };
  nav: NavGroup[];
  mobileTabs: NavItem[];
  children: React.ReactNode;
}

export default function Shell({ shopName, user, nav, mobileTabs, children }: ShellProps) {
  const pathname = usePathname();
  const [mOpen, setMOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);

  const today = new Date();
  const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const dateStr = `${days[today.getDay()]}, ${today.getDate()} de ${months[today.getMonth()]}`;

  return (
    <div className="ruby-app">
      {/* ---------- Sidebar (desktop) ---------- */}
      <aside className="ruby-sidebar ruby-desktop-only">
        <div className="ruby-sidebar-brand">
          <div className="ruby-brand-mark">
            <RubyMark size={30} />
          </div>
          <div className="ruby-brand-name">
            <div className="ruby-brand-wordmark">Ruby</div>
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
            <Avatar name={user.name} hue={user.hue ?? 18} size={34} />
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
          <div className="ruby-topbar-search">
            <Icon name="search" size={16} className="ruby-topbar-search-icon" />
            <input className="ruby-topbar-search-input" placeholder="Buscar cliente, reserva o servicio…" />
            <kbd className="ruby-topbar-kbd">⌘K</kbd>
          </div>
          <div className="ruby-topbar-actions">
            <div className="ruby-topbar-date">{dateStr}</div>
            <button className="ruby-icon-btn" title="Notificaciones">
              <Icon name="bell" size={18} />
              <span className="ruby-icon-btn-dot" />
            </button>
            <Link href="/dashboard/bookings/new" className="ruby-btn ruby-btn-primary">
              <Icon name="plus" size={16} />
              Nueva reserva
            </Link>
          </div>
        </header>

        {/* ---------- Mobile top bar ---------- */}
        <header className="ruby-mtopbar">
          <div className="ruby-mtopbar-l">
            <div className="ruby-brand-mark ruby-brand-mark-sm">
              <RubyMark size={22} />
            </div>
            <div className="ruby-mtopbar-title">Ruby</div>
          </div>
          <div className="ruby-mtopbar-r">
            <button className="ruby-icon-btn" onClick={() => setMOpen(!mOpen)}>
              <Icon name={mOpen ? "x" : "dots"} size={18} />
            </button>
          </div>
        </header>

        {mOpen && (
          <div className="ruby-mobile-only" style={{ padding: "8px 14px" }}>
            <form action={logoutAction}>
              <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                <Icon name="logout" size={15} /> Cerrar sesión · {user.name}
              </button>
            </form>
          </div>
        )}

        <div className="ruby-content">{children}</div>

        {/* ---------- Mobile bottom tab ---------- */}
        <nav className="ruby-mtab" aria-label="Navegación">
          {mobileTabs.map((t) => {
            const active = isActive(t.href);
            return (
              <Link key={t.href} href={t.href} className={`ruby-mtab-item ${active ? "is-active" : ""}`}>
                <div className="ruby-mtab-icon-wrap">
                  <Icon name={t.icon} size={22} stroke={active ? 2 : 1.5} />
                  {t.badge ? <span className="ruby-mtab-badge">{t.badge}</span> : null}
                </div>
                <span className="ruby-mtab-label">{t.label}</span>
                {active && <span className="ruby-mtab-indicator" />}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
