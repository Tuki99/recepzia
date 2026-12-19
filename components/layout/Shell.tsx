"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, RubyMark, Avatar } from "@/components/ui";
import { logoutAction } from "@/app/login/actions";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { useSector } from "@/components/BotName";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  gold?: boolean;
  badge?: number;
  /** Cifra discreta junto a la sección (citas de hoy, clientes…). */
  count?: number;
  /** Activa solo con la ruta exacta (p. ej. «Hoy» = /dashboard). */
  exact?: boolean;
  /** Rutas que pertenecen a esta sección (por defecto, el propio href). */
  match?: string[];
  /** Subpestañas de la sección, pintadas encima del contenido. */
  sub?: { href: string; label: string }[];
  /** Botón central destacado de la barra móvil (nueva cita). */
  primary?: boolean;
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
  /** Gestión (Negocio, Equipo, Ajustes…): en el móvil, dentro del menú de la cuenta. */
  accountItems?: NavItem[];
  notifications?: { items: NotificationItem[]; unseenCount: number };
  /** La campana representa eventos globales del negocio; no se muestra sin ese permiso. */
  showNotifications?: boolean;
  tz?: string;
  primaryAction?: PrimaryAction;
  /** Sin permiso para crear citas no se ofrece «Nueva cita». */
  hidePrimaryAction?: boolean;
  /** Estado de Ruby (WhatsApp) en la parte baja del menú lateral. */
  rubyStatus?: { on: boolean; label: string; detail: string; href: string };
  children: React.ReactNode;
}

export default function Shell({ shopName, user, nav, mobileTabs, accountItems = [], notifications, showNotifications = true, tz = "Europe/Madrid", primaryAction, hidePrimaryAction = false, rubyStatus, children }: ShellProps) {
  const pathname = usePathname();
  const sector = useSector();
  const roleLabel = user.role === "barber" ? sector.staffSingular : ROLE_LABEL[user.role];
  const [mOpen, setMOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const under = (p: string) => pathname === p || pathname.startsWith(p + "/");
  const isActive = (item: NavItem) => {
    if (item.primary) return false;
    if (item.exact || item.href === "/admin") return pathname === item.href;
    return (item.match ?? [item.href]).some(under);
  };
  const currentItem = nav.flatMap((group) => group.items).find((item) => isActive(item));
  // Subpestaña activa: la de ruta más larga que contenga la actual
  // (/dashboard/bookings/new sigue marcando «Lista de citas»).
  const currentSub = currentItem?.sub
    ?.filter((s) => under(s.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const action = primaryAction ?? { href: "/dashboard/bookings/new", label: "Nueva cita", icon: "plus" };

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

  // La subpestaña activa siempre a la vista, aunque la fila se deslice.
  useEffect(() => {
    document.querySelector(".ruby-subtab.is-active")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pathname]);

  const initials = user.name.split(/\s+/).map((w) => w.replace(/[^\p{L}]/gu, "")).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "·";
  // Pantallas de tarea (nueva cita, nuevo cliente…): sin subpestañas que
  // marquen otra cosa como activa.
  const taskTitle = /\/new$/.test(pathname) ? "Nueva cita" : /^\/dashboard\/bookings\/[^/]+$/.test(pathname) ? "Cita" : pathname === "/dashboard/mi-horario" ? "Mi horario" : pathname === "/dashboard/ayuda" ? "Ayuda" : /^\/dashboard\/whatsapp\/(?!probar)[^/]+$/.test(pathname) ? "Chat" : null;
  const taskScreen = !!taskTitle;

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
                const active = isActive(item);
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
                    {item.badge ? <span className="ruby-nav-pill">{item.badge}</span> : item.count != null ? <span className="ruby-nav-count ruby-num">{item.count}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="ruby-sidebar-foot">
          {rubyStatus && (
            <Link href={rubyStatus.href} className={`ruby-status-card ${rubyStatus.on ? "is-on" : "is-off"}`}>
              <span className="ruby-status-title"><i aria-hidden="true" />{rubyStatus.label}</span>
              <span className="ruby-status-detail">{rubyStatus.detail}</span>
            </Link>
          )}
          <div className="ruby-user">
            <Avatar name={user.name} hue={18} size={34} />
            <div className="ruby-user-meta">
              <div className="ruby-user-name">{user.name}</div>
              <div className="ruby-user-role">{roleLabel}</div>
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
            {!hidePrimaryAction && (
              <Link href={action.href} className="ruby-btn ruby-btn-primary">
                <Icon name={action.icon} size={16} />
                {action.label}
              </Link>
            )}
          </div>
        </header>

        {/* ---------- Mobile top bar ---------- */}
        <header className="ruby-mtopbar">
          <div className="ruby-mtopbar-l">
            <div className="ruby-brand-mark ruby-brand-mark-sm">
              <RubyMark size={22} />
            </div>
            <div className="ruby-mtopbar-copy">
              <div className="ruby-mtopbar-title">{taskTitle ?? (currentItem?.label || "Panel")}</div>
              <div className="ruby-mtopbar-context" title={shopName}>{!taskScreen && currentSub && currentSub.href !== currentItem?.href ? `${currentSub.label} · ${shopName}` : shopName}</div>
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
            {/* «Nueva cita» vive en el botón central de la barra inferior;
                tus iniciales abren la cuenta: Negocio, Equipo, Ajustes, salir. */}
            <button
              className="ruby-account-btn"
              onClick={() => setMOpen(!mOpen)}
              aria-label={mOpen ? "Cerrar el menú de tu cuenta" : user.role === "barber" ? "Tu cuenta y tu horario" : "Tu cuenta, negocio y ajustes"}
              aria-expanded={mOpen}
            >
              {mOpen ? <Icon name="x" size={18} /> : initials}
            </button>
          </div>
        </header>

        {mOpen && (
          <div className="ruby-msheet-overlay" onClick={() => setMOpen(false)}>
            <div ref={menuRef} className="ruby-msheet" role="dialog" aria-modal="true" aria-label="Menú completo" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
              <div className="ruby-msheet-grip" />
              <div className="ruby-msheet-head">
                <Avatar name={user.name} hue={18} size={44} />
                <div>
                  <div className="ruby-msheet-title">{user.name}</div>
                  <div className="ruby-msheet-sub">{roleLabel} · {shopName}</div>
                </div>
              </div>
              <div className="ruby-msheet-list">
                {accountItems.map((item) => {
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`ruby-msheet-row ${active ? "is-active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMOpen(false)}
                    >
                      <Icon name={item.icon} size={20} stroke={1.7} />
                      <span>{item.label}</span>
                      <Icon name="chevronR" size={16} className="ruby-msheet-chev" />
                    </Link>
                  );
                })}
              </div>
              <form action={logoutAction} className="ruby-msheet-foot">
                <button type="submit" className="ruby-btn ruby-btn-secondary" style={{ width: "100%", justifyContent: "center" }}>
                  <Icon name="logout" size={15} /> Cerrar sesión · {user.name}
                </button>
              </form>
            </div>
          </div>
        )}

        <CommandPalette />
        <main className="ruby-content">
          {!taskScreen && currentItem?.sub && currentItem.sub.length > 1 && (
            <nav className="ruby-subtabs" aria-label={`Secciones de ${currentItem.label}`}>
              {currentItem.sub.map((s) => {
                const on = s.href === currentSub?.href;
                return (
                  <Link key={s.href} href={s.href} className={`ruby-subtab ${on ? "is-active" : ""}`} aria-current={on ? "page" : undefined}>
                    {s.label}
                  </Link>
                );
              })}
            </nav>
          )}
          {children}
        </main>

        {/* ---------- Mobile bottom tab ---------- */}
        <nav className="ruby-mtab" aria-label="Navegación">
          {mobileTabs.map((t) => {
            if (t.primary) {
              return (
                <Link key={t.href} href={t.href} className="ruby-mtab-item ruby-mtab-primary" aria-label="Nueva cita">
                  <span className="ruby-mtab-primary-btn"><Icon name={t.icon} size={24} stroke={2} /></span>
                  <span className="ruby-mtab-label">{t.label}</span>
                </Link>
              );
            }
            const active = isActive(t);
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
        </nav>
      </div>
    </div>
  );
}
