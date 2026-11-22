import type { Role } from "./constants";
import type { NavGroup, NavItem } from "@/components/layout/Shell";

import { VERTICALS } from "./vertical";

/**
 * Navegación del panel (v3): cinco secciones en vez de trece entradas.
 *  Hoy · Agenda · Clientes · Ruby · Negocio  (+ Orquestador para el admin)
 * Cada sección agrupa sus pantallas en `match` (rutas que la marcan como
 * activa) y `sub` (subpestañas que el Shell pinta encima del contenido), así
 * ninguna pantalla existente pierde su ruta.
 */
export function buildNav(
  role: Role,
  opts: { waUnread?: number; waiting?: number } = {},
  vertical = "barberia"
): {
  nav: NavGroup[];
  mobileTabs: NavItem[];
} {
  const isOwnerPlus = role === "owner" || role === "admin";
  const isBarber = role === "barber";
  const v = VERTICALS[vertical] || VERTICALS.barberia;
  const waBadge = opts.waUnread || undefined;

  const hoy: NavItem = { href: "/dashboard", label: isBarber ? "Mi día" : "Hoy", icon: "sun", exact: true };

  const agenda: NavItem = {
    href: "/dashboard/calendar",
    label: "Agenda",
    icon: "calendar",
    match: ["/dashboard/calendar", "/dashboard/bookings"],
    sub: [
      { href: "/dashboard/calendar", label: "Calendario" },
      { href: "/dashboard/bookings", label: "Lista de citas" },
    ],
  };

  const clientes: NavItem = {
    href: "/dashboard/clients",
    label: "Clientes",
    icon: "users",
    match: isOwnerPlus ? ["/dashboard/clients", "/dashboard/waitlist"] : ["/dashboard/clients"],
    sub: isOwnerPlus
      ? [
          { href: "/dashboard/clients", label: "Clientes" },
          { href: "/dashboard/waitlist", label: opts.waiting ? `En espera · ${opts.waiting}` : "En espera" },
        ]
      : undefined,
  };

  const ruby: NavItem = isOwnerPlus
    ? {
        href: "/dashboard/whatsapp",
        label: "Ruby",
        icon: "sparkle",
        gold: true,
        badge: waBadge,
        match: ["/dashboard/whatsapp", "/dashboard/asistente"],
        sub: [
          { href: "/dashboard/whatsapp", label: "Conversaciones" },
          { href: "/dashboard/asistente", label: "Asistente" },
        ],
      }
    : { href: "/dashboard/asistente", label: "Asistente", icon: "sparkle", gold: true };

  const negocio: NavItem = {
    href: "/dashboard/negocio",
    label: "Negocio",
    icon: "chart",
    match: ["/dashboard/negocio", "/dashboard/metrics", "/dashboard/revenue", "/dashboard/services", "/dashboard/staff", "/dashboard/audit", "/dashboard/settings"],
    sub: [
      { href: "/dashboard/negocio", label: "Resumen" },
      { href: "/dashboard/metrics", label: "Métricas" },
      { href: "/dashboard/revenue", label: "Ingresos" },
      { href: "/dashboard/services", label: "Servicios" },
      { href: "/dashboard/staff", label: v.staffPlural },
      { href: "/dashboard/audit", label: "Actividad" },
      { href: "/dashboard/settings", label: "Ajustes" },
    ],
  };

  // El barbero no gestiona el negocio: sus números están en «Mis números».
  const misNumeros: NavItem = { href: "/dashboard/metrics", label: "Mis números", icon: "chart" };

  const main: NavItem[] = isOwnerPlus ? [hoy, agenda, clientes, ruby, negocio] : [hoy, agenda, clientes, ruby, misNumeros];
  const groups: NavGroup[] = [{ label: null, items: main }];
  if (role === "admin") {
    groups.push({ label: "Recepzia", items: [{ href: "/admin", label: "Orquestador", icon: "server", gold: true }] });
  }

  // Móvil: cuatro secciones y, en el centro, el botón de nueva cita.
  // «Negocio» queda en el menú «···» de arriba (se usa poco desde el móvil).
  const newBooking: NavItem = { href: "/dashboard/bookings/new", label: "Cita", icon: "plus", primary: true };
  const mobileTabs: NavItem[] = [hoy, agenda, newBooking, clientes, ruby];

  return { nav: groups, mobileTabs };
}
