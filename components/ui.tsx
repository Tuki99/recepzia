// Ruby — primitivas de UI server-safe (sin hooks ni handlers).
// Portadas del sistema de diseño del prototipo, tipadas.
import * as React from "react";
import { eur, type BookingStatus, STATUS_META } from "@/lib/constants";

// ---------- Iconos (24x24 stroke) ----------
const ICONS: Record<string, React.ReactNode> = {
  gem: (<g><path d="M5 9 L8 4 L16 4 L19 9 L12 21 Z" /><path d="M5 9 L19 9" /><path d="M8 4 L12 9 L16 4" /><path d="M5 9 L12 21 M19 9 L12 21" /></g>),
  calendar: (<g><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 9.5 H20.5" /><path d="M8 3 V6 M16 3 V6" /></g>),
  clock: (<g><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5 V12 L15 14" /></g>),
  users: (<g><circle cx="9" cy="9" r="3.5" /><path d="M2.5 19 C3 15.5 5.5 13.5 9 13.5 C12.5 13.5 15 15.5 15.5 19" /><circle cx="16.5" cy="8" r="2.8" /><path d="M16.5 12.5 C19 12.5 21 14 21.5 17" /></g>),
  user: (<g><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20 C5 16 8.2 14 12 14 C15.8 14 19 16 19.5 20" /></g>),
  book: (<g><path d="M5 5 V19 H17 C18.1 19 19 19.9 19 21 V7 C19 5.9 18.1 5 17 5 H5 Z" /><path d="M5 19 C5 17.9 5.9 17 7 17 H19" /><path d="M9 9 H15 M9 12 H14" /></g>),
  scissors: (<g><circle cx="6" cy="6.5" r="2.5" /><circle cx="6" cy="17.5" r="2.5" /><path d="M8 8 L20 19 M8 16 L20 5" /><path d="M11.5 12 L14 13.5 M14 10.5 L11.5 12" /></g>),
  razor: (<g><path d="M3 4 L9 10 M14 5 L20 5 C21 5 21 6 20.5 6.5 L11 16 C10 17 8 17 7 16 C6 15 6 13 7 12 L14 5 Z" /></g>),
  team: (<g><circle cx="12" cy="7" r="3.2" /><circle cx="5.5" cy="9.5" r="2.5" /><circle cx="18.5" cy="9.5" r="2.5" /><path d="M2 18 C2.5 15 4 13.5 6 13.5 M22 18 C21.5 15 20 13.5 18 13.5 M6 19 C6.5 15.5 9 14 12 14 C15 14 17.5 15.5 18 19" /></g>),
  chat: (<g><path d="M4 5 H20 V16 H13 L8 20 V16 H4 Z" /><circle cx="9" cy="10.5" r=".8" fill="currentColor" /><circle cx="12" cy="10.5" r=".8" fill="currentColor" /><circle cx="15" cy="10.5" r=".8" fill="currentColor" /></g>),
  money: (<g><circle cx="12" cy="12" r="8.5" /><path d="M14.5 9.5 C14 8.5 13 8 12 8 C10.5 8 9.5 8.8 9.5 10 C9.5 11.2 10.5 11.5 12 12 C13.5 12.5 14.5 13 14.5 14.2 C14.5 15.4 13.5 16 12 16 C11 16 10 15.5 9.5 14.5" /><path d="M12 6.5 V8 M12 16 V17.5" /></g>),
  trophy: (<g><path d="M8 4 H16 V11 C16 13.5 14 15 12 15 C10 15 8 13.5 8 11 Z" /><path d="M8 6 H4.5 V8 C4.5 10 6 11.5 8 11.5 M16 6 H19.5 V8 C19.5 10 18 11.5 16 11.5" /><path d="M12 15 V18 M8 20 H16 M9 18 H15 V20" /></g>),
  fire: (<g><path d="M12 21 C8 21 5 18 5 14.5 C5 11.5 7 9.5 8 8 C8.5 9 9.5 9.5 10 9 C10 7 9.5 4.5 12 3 C12 6 14 7.5 15.5 9.5 C17 11.5 18 13 18 15 C18 18.5 15.5 21 12 21 Z" /></g>),
  star: (<g><path d="M12 3.5 L14.5 9 L20.5 9.8 L16 14 L17.2 20 L12 17 L6.8 20 L8 14 L3.5 9.8 L9.5 9 Z" /></g>),
  chart: (<g><path d="M4 4 V20 H20" /><path d="M7 16 L11 11 L14 13 L19 7" /></g>),
  cog: (<g><circle cx="12" cy="12" r="3" /><path d="M12 2 V5 M12 19 V22 M4.2 4.2 L6.3 6.3 M17.7 17.7 L19.8 19.8 M2 12 H5 M19 12 H22 M4.2 19.8 L6.3 17.7 M17.7 6.3 L19.8 4.2" /></g>),
  logout: (<g><path d="M14 4 H18 C19 4 20 5 20 6 V18 C20 19 19 20 18 20 H14" /><path d="M10 8 L14 12 L10 16 M14 12 H3.5" /></g>),
  search: (<g><circle cx="11" cy="11" r="6.5" /><path d="M15.7 15.7 L20 20" /></g>),
  plus: (<g><path d="M12 5 V19 M5 12 H19" /></g>),
  "arrow-left": (<g><path d="M19 12 H5" /><path d="M11 18 L5 12 L11 6" /></g>),
  bell: (<g><path d="M6 17 V11 C6 7.5 8.5 5 12 5 C15.5 5 18 7.5 18 11 V17 H6 Z" /><path d="M4 17 H20" /><path d="M10 20 C10.5 20.6 11.2 21 12 21 C12.8 21 13.5 20.6 14 20" /></g>),
  check: (<g><path d="M5 12.5 L10 17.5 L19 7.5" /></g>),
  x: (<g><path d="M6 6 L18 18 M18 6 L6 18" /></g>),
  chevronR: (<g><path d="M9 5 L16 12 L9 19" /></g>),
  chevronL: (<g><path d="M15 5 L8 12 L15 19" /></g>),
  chevronD: (<g><path d="M5 9 L12 16 L19 9" /></g>),
  sun: (<g><circle cx="12" cy="12" r="4" /><path d="M12 2 V4 M12 20 V22 M4.2 4.2 L5.6 5.6 M18.4 18.4 L19.8 19.8 M2 12 H4 M20 12 H22 M4.2 19.8 L5.6 18.4 M18.4 5.6 L19.8 4.2" /></g>),
  moon: (<g><path d="M20 14.5 C19 17.5 16 20 12.5 20 C8.5 20 5 16.5 5 12.5 C5 9 7.5 6 10.5 5 C10 7 10.5 9.5 12 11 C13.5 12.5 16 13 18 12.5 C18.7 13 19.5 13.5 20 14.5 Z" /></g>),
  filter: (<g><path d="M4 5 H20 L14 12 V19 L10 21 V12 Z" /></g>),
  phone: (<g><path d="M5 4 H8.5 L10 8 L7.5 9.5 C8 11.5 10 14 12.5 14.5 L14 12 L18 13.5 V17 C18 18.5 16.5 20 15 20 C9 19.5 5 15.5 4 9 C4 6.5 5 4 5 4 Z" /></g>),
  mic: (<g><rect x="8.5" y="3" width="7" height="12" rx="3.5" /><path d="M5.5 11.5 C5.5 15.1 8.2 17.5 12 17.5 C15.8 17.5 18.5 15.1 18.5 11.5 M12 17.5 V21 M8.5 21 H15.5" /></g>),
  mail: (<g><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6 L12 13 L20.5 6" /></g>),
  heart: (<g><path d="M12 20 C7 16.5 4 13.5 4 10 C4 7.5 6 5.5 8.5 5.5 C10 5.5 11.2 6.2 12 7.5 C12.8 6.2 14 5.5 15.5 5.5 C18 5.5 20 7.5 20 10 C20 13.5 17 16.5 12 20 Z" /></g>),
  arrowUp: (<g><path d="M12 19 V5 M5 12 L12 5 L19 12" /></g>),
  arrowDown: (<g><path d="M12 5 V19 M5 12 L12 19 L19 12" /></g>),
  arrowRight: (<g><path d="M5 12 H19 M13 6 L19 12 L13 18" /></g>),
  grid: (<g><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></g>),
  eye: (<g><path d="M2.5 12 C5 7 8.5 5 12 5 C15.5 5 19 7 21.5 12 C19 17 15.5 19 12 19 C8.5 19 5 17 2.5 12 Z" /><circle cx="12" cy="12" r="3" /></g>),
  dots: (<g><circle cx="6" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="18" cy="12" r="1.4" fill="currentColor" /></g>),
  home: (<g><path d="M4 11 L12 4 L20 11 V19 C20 19.5 19.5 20 19 20 H14 V14 H10 V20 H5 C4.5 20 4 19.5 4 19 Z" /></g>),
  bolt: (<g><path d="M13 3 L5 13 H11 L9 21 L18 10 H12 Z" /></g>),
  refresh: (<g><path d="M20 11 A8 8 0 1 0 19 15 M20 5 V11 H14" /></g>),
  server: (<g><rect x="3.5" y="4" width="17" height="6" rx="1.5" /><rect x="3.5" y="14" width="17" height="6" rx="1.5" /><path d="M7 7 H7.01 M7 17 H7.01" /></g>),
  shield: (<g><path d="M12 3 L19 6 V11 C19 15.5 16 19 12 21 C8 19 5 15.5 5 11 V6 Z" /><path d="M9 12 L11 14 L15 9.5" /></g>),
  sparkle: (<g><path d="M12 3 L13.5 9 L19 10.5 L13.5 12 L12 18 L10.5 12 L5 10.5 L10.5 9 Z" /><path d="M18 16 L18.8 18.2 L21 19 L18.8 19.8 L18 22 L17.2 19.8 L15 19 L17.2 18.2 Z" /></g>),
  pause: (<g><rect x="6.5" y="5" width="3.5" height="14" rx="1" /><rect x="14" y="5" width="3.5" height="14" rx="1" /></g>),
  play: (<g><path d="M7 5 L19 12 L7 19 Z" /></g>),
  send: (<g><path d="M4 12 L20 4 L14 20 L11.5 13.5 Z" /><path d="M11.5 13.5 L20 4" /></g>),
  whatsapp: (<g><path d="M4 20 L5.3 16 A8 8 0 1 1 8 18.7 Z" /><path d="M9 9 C9 11 11 14 14.5 15 C15.5 14.5 15.5 13.5 15.5 13 L13.5 12 L12.5 13 C11.5 12.5 11 12 10.5 11 L11.5 10 L10.5 8 C10 8 9 8 9 9 Z" fill="currentColor" stroke="none" /></g>),
  pencil: (<g><path d="M4 20 H8 L18 10 L14 6 L4 16 Z" /><path d="M13 7 L17 11" /></g>),
  trash: (<g><path d="M5 7 H19" /><path d="M9 7 V5.2 C9 4.6 9.5 4 10.2 4 H13.8 C14.5 4 15 4.6 15 5.2 V7" /><path d="M6.5 7 L7.4 19 C7.45 19.6 8 20 8.5 20 H15.5 C16 20 16.55 19.6 16.6 19 L17.5 7" /><path d="M10 11 V16 M14 11 V16" /></g>),
  download: (<g><path d="M12 4 V14 M8 10 L12 14 L16 10" /><path d="M5 19 H19" /></g>),
  columns: (<g><rect x="4" y="5" width="4.5" height="14" rx="1" /><rect x="9.75" y="5" width="4.5" height="14" rx="1" /><rect x="15.5" y="5" width="4.5" height="14" rx="1" /></g>),
  list: (<g><path d="M4 6 H20 M4 12 H20 M4 18 H20" /></g>),
  mapPin: (<g><path d="M12 21 C12 21 19 15 19 10 A7 7 0 1 0 5 10 C5 15 12 21 12 21 Z" /><circle cx="12" cy="10" r="2.5" /></g>),
  tag: (<g><path d="M4 4 H11 L20 13 L13 20 L4 11 Z" /><circle cx="8" cy="8" r="1.2" fill="currentColor" /></g>),
  external: (<g><path d="M14 5 H19 V10" /><path d="M19 5 L11 13" /><path d="M18 14 V18 C18 18.5 17.5 19 17 19 H6 C5.5 19 5 18.5 5 18 V7 C5 6.5 5.5 6 6 6 H10" /></g>),
  globe: (<g><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12 H20.5 M12 3.5 C14 6 14 18 12 20.5 C10 18 10 6 12 3.5" /></g>),
};

export function Icon({
  name,
  size = 20,
  stroke = 1.5,
  className = "",
}: {
  name: string;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICONS[name] || null}
    </svg>
  );
}

// ---------- Logomark (gema rubí) ----------
// Recepzia brand mark — the reception desk bell (brass dome, navy base).
export function RubyMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <path d="M40 118 C40 80 66 52 100 52 C134 52 160 80 160 118 Z" fill="none" stroke="var(--gold)" strokeWidth="14" strokeLinejoin="round" />
      <rect x="92" y="34" width="16" height="22" rx="6" fill="var(--fg-1)" />
      <rect x="80" y="24" width="40" height="16" rx="8" fill="var(--fg-1)" />
      <rect x="30" y="124" width="140" height="30" rx="15" fill="none" stroke="var(--fg-1)" strokeWidth="14" />
    </svg>
  );
}

export function WaveDivider({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 8" preserveAspectRatio="none" className={`ruby-wave ${className}`} aria-hidden="true">
      <path d="M0 4 Q 12.5 1, 25 4 T 50 4 T 75 4 T 100 4 T 125 4 T 150 4 T 175 4 T 200 4" stroke="var(--gold)" strokeWidth=".5" fill="none" opacity=".5" />
    </svg>
  );
}

// ---------- Avatar ----------
export function Avatar({
  name,
  initials,
  hue,
  size = 36,
  online,
  vip,
  ring,
}: {
  name?: string;
  initials?: string;
  hue?: number;
  size?: number;
  online?: boolean;
  vip?: boolean;
  ring?: boolean;
}) {
  const bg =
    hue !== undefined
      ? `linear-gradient(135deg, oklch(0.62 0.14 ${hue}), oklch(0.45 0.16 ${hue}))`
      : "linear-gradient(135deg, var(--ruby), var(--ruby-dark))";
  const clean = (name || "").replace(/[^\p{L}\s]/gu, "").trim();
  const text = initials || (clean ? clean.split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase() : "?");
  return (
    <div
      className="ruby-avatar"
      style={{ width: size, height: size, background: bg, boxShadow: ring ? `0 0 0 2px var(--ruby), 0 0 0 4px var(--bg-1)` : undefined }}
      title={name}
    >
      <span style={{ fontSize: size * 0.4 }}>{text}</span>
      {online && <span className="ruby-avatar-dot" />}
      {vip && <span className="ruby-avatar-vip"><Icon name="star" size={9} stroke={2.5} /></span>}
    </div>
  );
}

// ---------- Badge ----------
export function Badge({
  status,
  children,
  color,
  icon,
  size = "md",
}: {
  status?: BookingStatus;
  children?: React.ReactNode;
  color?: "success" | "warning" | "danger" | "muted" | "gold";
  icon?: string;
  size?: "sm" | "md";
}) {
  const s = status ? STATUS_META[status] : null;
  const c = color || (s && s.color) || "muted";
  const ic = icon || (s && s.icon);
  return (
    <span className={`ruby-badge ruby-badge-${c} ruby-badge-${size}`}>
      {ic && <Icon name={ic} size={size === "sm" ? 10 : 12} stroke={2} />}
      {children || (s && s.label)}
    </span>
  );
}

// ---------- StatTile ----------
export function StatTile({
  label,
  value,
  prefix,
  suffix,
  delta,
  deltaLabel,
  icon,
  accent = "ruby",
  sparkData,
}: {
  label: string;
  value: React.ReactNode;
  prefix?: string;
  suffix?: string;
  delta?: number;
  deltaLabel?: string;
  icon?: string;
  accent?: "ruby" | "gold" | "success" | "warning" | "danger" | "violet";
  sparkData?: number[];
}) {
  const positive = (delta || 0) >= 0;
  return (
    <div className={`ruby-stat ruby-stat-${accent}`}>
      <div className="ruby-stat-head">
        <span className="ruby-stat-label">{label}</span>
        {icon && <div className="ruby-stat-icon"><Icon name={icon} size={16} stroke={1.6} /></div>}
      </div>
      <div className="ruby-stat-value">
        {prefix && <span className="ruby-stat-affix">{prefix}</span>}
        <span className="ruby-stat-num">{value}</span>
        {suffix && <span className="ruby-stat-affix">{suffix}</span>}
      </div>
      <div className="ruby-stat-foot">
        {delta !== undefined && (
          <span className={`ruby-stat-delta ${positive ? "is-up" : "is-down"}`}>
            <Icon name={positive ? "arrowUp" : "arrowDown"} size={11} stroke={2.5} />
            {Math.abs(delta)}%
          </span>
        )}
        {deltaLabel && <span className="ruby-stat-delta-label">{deltaLabel}</span>}
        {sparkData && <Sparkline data={sparkData} className="ruby-stat-spark" />}
      </div>
    </div>
  );
}

// ---------- Sparkline ----------
export function Sparkline({
  data,
  width = 80,
  height = 24,
  className = "",
  stroke = "currentColor",
  fill = true,
}: {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  stroke?: string;
  fill?: boolean;
}) {
  if (!data || !data.length) return null;
  const min = Math.min(...data),
    max = Math.max(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);
  const points = data.map((v, i) => [i * stepX, height - ((v - min) / range) * (height - 4) - 2]);
  const line = points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  return (
    <svg width={width} height={height} className={className} aria-hidden="true">
      {fill && <path d={area} fill={stroke} opacity=".14" />}
      <path d={line} stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ---------- HBar (lista de barras horizontales) ----------
export function HBar({
  items,
  accent = "var(--ruby)",
  formatValue,
}: {
  items: { name: string; value: number; sub?: string }[];
  accent?: string;
  formatValue?: (it: { name: string; value: number; sub?: string }) => React.ReactNode;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <div className="ruby-hbar">
      {items.map((it, i) => (
        <div key={i} className="ruby-hbar-row" style={{ animationDelay: `${i * 60}ms` }}>
          <div className="ruby-hbar-name">{it.name}</div>
          <div className="ruby-hbar-track">
            <div className="ruby-hbar-fill" style={{ width: `${(it.value / max) * 100}%`, background: `linear-gradient(90deg, ${accent}, color-mix(in oklch, ${accent}, var(--gold) 35%))` }} />
          </div>
          <div className="ruby-hbar-value">{formatValue ? formatValue(it) : it.value}</div>
        </div>
      ))}
    </div>
  );
}

// ---------- Money ----------
export function Money({ cents, className = "" }: { cents: number; className?: string }) {
  return <span className={`ruby-num ${className}`}>€{eur(cents)}</span>;
}

// ---------- Page head ----------
export function PageHead({
  eyebrow,
  title,
  sub,
  actions,
}: {
  eyebrow?: string;
  title: string;
  sub?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="ruby-page-head">
      <div>
        {eyebrow && (
          <div className="ruby-eyebrow">
            <WaveDivider className="ruby-wave" />
            <span>{eyebrow}</span>
          </div>
        )}
        <h1 className="ruby-page-title">{title}</h1>
        {sub && <p className="ruby-page-sub">{sub}</p>}
      </div>
      {actions && <div className="ruby-page-actions">{actions}</div>}
    </div>
  );
}

// ---------- Empty state ----------
// Recepzia empty state — floating ceramic prop render (falls back to an icon niche).
export function EmptyState({
  icon = "scissors",
  image = "/recepzia/barber-chair.png",
  title,
  children,
  action,
  compact = false,
}: {
  icon?: string;
  image?: string | null;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div style={{ textAlign: "center", padding: compact ? "26px 16px" : "56px 20px", color: "var(--fg-2)", display: "flex", flexDirection: "column", alignItems: "center" }}>
      {image ? (
        <img src={image} alt="" className="ruby-empty-img" style={{ width: compact ? 88 : 132, height: "auto", marginBottom: compact ? 10 : 14 }} />
      ) : (
        <div style={{ width: compact ? 48 : 64, height: compact ? 48 : 64, margin: "0 auto 14px", borderRadius: compact ? 14 : 18, background: "var(--ruby-soft)", color: "var(--ruby)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon name={icon} size={compact ? 22 : 30} stroke={1.4} />
        </div>
      )}
      <div style={{ fontFamily: "var(--font-display)", fontSize: compact ? 17 : 22, fontWeight: 700, color: "var(--fg-0)" }}>{title}</div>
      {children && <p style={{ fontSize: compact ? 13 : 14, marginTop: 6, maxWidth: "42ch" }}>{children}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

// ---------- Skeletons de carga (usados por los loading.tsx de cada ruta) ----------
export function Skeleton({ w = "100%", h = 14, r = 8, style }: { w?: number | string; h?: number; r?: number; style?: React.CSSProperties }) {
  return <div className="ruby-skeleton" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function PageSkeleton({ variant = "list" }: { variant?: "list" | "cards" | "grid" | "chat" }) {
  const rows = (
    <div className="ruby-card" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Skeleton w={38} h={38} r={999} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 7 }}>
            <Skeleton w={`${52 - i * 6}%`} h={13} />
            <Skeleton w={`${74 - i * 4}%`} h={11} />
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="ruby-screen" aria-busy="true" aria-label="Cargando…">
      <div>
        <Skeleton w={90} h={10} style={{ marginBottom: 12 }} />
        <Skeleton w={240} h={34} style={{ marginBottom: 8 }} />
        <Skeleton w={180} h={12} />
      </div>
      {variant === "cards" && (
        <div className="ruby-grid ruby-grid-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ruby-card">
              <Skeleton w={110} h={11} style={{ marginBottom: 14 }} />
              <Skeleton w={80} h={30} />
            </div>
          ))}
        </div>
      )}
      {variant === "grid" ? (
        <div className="ruby-grid ruby-grid-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="ruby-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Skeleton w="55%" h={14} />
              <Skeleton w="80%" h={11} />
              <Skeleton w="40%" h={11} />
            </div>
          ))}
        </div>
      ) : variant === "chat" ? (
        <div className="ruby-card ruby-thread-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ display: "flex", justifyContent: i % 2 ? "flex-end" : "flex-start" }}>
              <Skeleton w={`${46 + (i % 3) * 10}%`} h={40} r={12} />
            </div>
          ))}
        </div>
      ) : (
        rows
      )}
    </div>
  );
}

/** Botón del sistema — única forma bendecida de crear botones nuevos.
 * Variantes: primary (navy CTA) · secondary · ghost · danger · gold. */
export function Button({
  variant = "secondary",
  size,
  loading = false,
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "gold";
  size?: "sm";
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      className={`ruby-btn ruby-btn-${variant}${size === "sm" ? " ruby-btn-sm" : ""} ${className}`.trim()}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading && <span className="ruby-btn-spinner" aria-hidden />}
      {children}
    </button>
  );
}
