import type { Role } from "./constants";
import type { NavGroup, NavItem } from "@/components/layout/Shell";

import { VERTICALS, assistantNameFor } from "./vertical";

/**
 * Navegación del panel (v4).
 *  Día a día: Hoy · Agenda · Clientes · Ruby
 *  Gestión:   Negocio · Equipo y servicios · Ajustes   (en el móvil, en el menú de la cuenta)
 * `match` marca qué rutas activan cada sección y `sub` las subpestañas que el
 * Shell pinta encima del contenido (como mucho cuatro, para que no se corten).
 */
export function buildNav(
  role: Role,
  opts: { waUnread?: number; waiting?: number; canCreate?: boolean; todayCount?: number; clientCount?: number; botName?: string } = {},
  vertical = "barberia"
): {
  nav: NavGroup[];
  mobileTabs: NavItem[];
  accountItems: NavItem[];
} {
  const isOwnerPlus = role === "owner" || role === "admin";
  const isBarber = role === "barber";
  const v = VERTICALS[vertical] || VERTICALS.barberia;
  const waBadge = opts.waUnread || undefined;
  const botName = opts.botName || assistantNameFor(vertical);

  const hoy: NavItem = { href: "/dashboard", label: isBarber ? "Mi día" : "Hoy", icon: "sun", exact: true };

  const agenda: NavItem = {
    href: "/dashboard/calendar",
    label: "Agenda",
    icon: "calendar",
    count: opts.todayCount,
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
    count: opts.clientCount,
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
        label: botName,
        icon: "sparkle",
        gold: true,
        badge: waBadge,
        match: ["/dashboard/whatsapp", "/dashboard/asistente"],
        sub: [
          { href: "/dashboard/whatsapp", label: "Conversaciones" },
          { href: "/dashboard/whatsapp/probar", label: `Probar a ${botName}` },
          { href: "/dashboard/asistente", label: "Asistente" },
        ],
      }
    : { href: "/dashboard/asistente", label: "Asistente", icon: "sparkle", gold: true };

  const negocio: NavItem = {
    href: "/dashboard/negocio",
    label: "Negocio",
    icon: "chart",
    match: ["/dashboard/negocio", "/dashboard/metrics", "/dashboard/revenue", "/dashboard/audit"],
    sub: [
      { href: "/dashboard/negocio", label: "Resumen" },
      { href: "/dashboard/metrics", label: "Métricas" },
      { href: "/dashboard/revenue", label: "Ingresos" },
      { href: "/dashboard/audit", label: "Actividad" },
    ],
  };

  const equipo: NavItem = {
    href: "/dashboard/staff",
    label: "Equipo",
    icon: "scissors",
    match: ["/dashboard/staff", "/dashboard/services"],
    sub: [
      { href: "/dashboard/staff", label: v.staffPlural },
      { href: "/dashboard/services", label: "Servicios" },
    ],
  };

  const ajustes: NavItem = { href: "/dashboard/settings", label: "Ajustes", icon: "cog" };

  // El barbero no gestiona el negocio: sus números están en «Mis números».
  const misNumeros: NavItem = { href: "/dashboard/metrics", label: "Mis números", icon: "chart" };
  const miHorario: NavItem = { href: "/dashboard/mi-horario", label: "Mi horario", icon: "clock" };
  const ayuda: NavItem = { href: "/dashboard/ayuda", label: "Ayuda", icon: "book" };

  const main: NavItem[] = [hoy, agenda, clientes, ruby];
  const gestion: NavItem[] = isOwnerPlus ? [negocio, equipo, ajustes, ayuda] : [miHorario, misNumeros, ayuda];
  const groups: NavGroup[] = [
    { label: null, items: main },
    { label: isOwnerPlus ? "Gestión" : "Lo tuyo", items: gestion },
  ];
  const admin: NavItem[] = role === "admin" ? [{ href: "/admin", label: "Orquestador", icon: "server", gold: true }] : [];
  if (admin.length) groups.push({ label: "Recepzia", items: admin });

  // Móvil: las cuatro secciones del día a día y, en el centro, nueva cita.
  // La gestión vive en el menú de la cuenta (botón con tus iniciales).
  const newBooking: NavItem = { href: "/dashboard/bookings/new", label: "Cita", icon: "plus", primary: true };
  // Sin permiso para crear citas, el botón central no aparece (antes llevaba a otra pantalla sin explicar nada).
  const mobileTabs: NavItem[] = opts.canCreate === false ? [hoy, agenda, clientes, ruby] : [hoy, agenda, newBooking, clientes, ruby];

  return { nav: groups, mobileTabs, accountItems: [...gestion, ...admin] };
}
