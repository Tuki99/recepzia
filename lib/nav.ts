import type { Role } from "./constants";
import type { NavGroup, NavItem } from "@/components/layout/Shell";

/** Construye la navegación visible según el rol y los avisos pendientes. */
export function buildNav(role: Role, opts: { waUnread?: number } = {}): {
  nav: NavGroup[];
  mobileTabs: NavItem[];
} {
  const isOwnerPlus = role === "owner" || role === "admin";
  const waBadge = opts.waUnread || undefined;

  const groups: NavGroup[] = [
    {
      label: null,
      items: [
        { href: "/dashboard", label: role === "barber" ? "Mi día" : "Agenda", icon: "calendar" },
        { href: "/dashboard/bookings", label: "Reservas", icon: "book" },
        { href: "/dashboard/clients", label: "Clientes", icon: "users" },
      ],
    },
    {
      label: "Gestión",
      items: [
        ...(isOwnerPlus
          ? [
              { href: "/dashboard/services", label: "Servicios", icon: "scissors" } as NavItem,
              { href: "/dashboard/staff", label: "Barberos", icon: "team" } as NavItem,
              { href: "/dashboard/waitlist", label: "Lista de espera", icon: "bell" } as NavItem,
            ]
          : []),
        { href: "/dashboard/whatsapp", label: "WhatsApp", icon: "whatsapp", badge: waBadge },
      ],
    },
    {
      label: "Análisis",
      items: [
        ...(isOwnerPlus
          ? [{ href: "/dashboard/asistente", label: "Asistente IA", icon: "sparkle", gold: true } as NavItem]
          : []),
        { href: "/dashboard/metrics", label: "Métricas", icon: "chart" },
        ...(isOwnerPlus
          ? [{ href: "/dashboard/revenue", label: "Ingresos", icon: "money", gold: true } as NavItem]
          : []),
      ],
    },
  ];

  // Sección de sistema (owner+)
  if (isOwnerPlus) {
    const sys: NavItem[] = [
      { href: "/dashboard/audit", label: "Actividad", icon: "clock" },
      { href: "/dashboard/settings", label: "Ajustes", icon: "cog" },
    ];
    if (role === "admin") {
      sys.unshift({ href: "/admin", label: "Orquestador", icon: "server", gold: true });
    }
    groups.push({ label: "Sistema", items: sys });
  }

  const mobileTabs: NavItem[] = [
    { href: "/dashboard", label: role === "barber" ? "Mi día" : "Agenda", icon: "calendar" },
    { href: "/dashboard/bookings", label: "Reservas", icon: "book" },
    { href: "/dashboard/clients", label: "Clientes", icon: "users" },
    { href: "/dashboard/whatsapp", label: "Chat", icon: "whatsapp", badge: waBadge },
  ];

  return { nav: groups, mobileTabs };
}
