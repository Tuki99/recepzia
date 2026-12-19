import { requireAdmin } from "@/lib/ctx";
import Shell from "@/components/layout/Shell";
import type { NavGroup, NavItem } from "@/components/layout/Shell";
import type { Role } from "@/lib/constants";
import { FeedbackProvider } from "@/components/ui/feedback";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();

  const nav: NavGroup[] = [
    { label: "Recepzia", items: [
      { href: "/admin", label: "Cuentas", icon: "server", gold: true },
      { href: "/admin/leads", label: "Leads", icon: "users" },
      { href: "/admin/consumo", label: "Consumo y exceso", icon: "money" },
      { href: "/admin/users", label: "Usuarios", icon: "user" },
      { href: "/admin/audit", label: "Auditoría", icon: "eye" },
      { href: "/admin/system", label: "Estado del sistema", icon: "shield" },
      { href: "/admin/seguridad", label: "Seguridad", icon: "shield" },
      { href: "/admin/settings", label: "Ajustes", icon: "cog" },
    ] },
  ];
  const mobileTabs: NavItem[] = [
    { href: "/admin", label: "Cuentas", icon: "server" },
    { href: "/admin/leads", label: "Leads", icon: "users" },
    { href: "/admin/system", label: "Sistema", icon: "shield" },
    { href: "/admin/settings", label: "Ajustes", icon: "cog" },
  ];

  return (
    <Shell
      shopName="Recepzia"
      user={{ name: session.name, email: session.email, role: session.role as Role }}
      nav={nav}
      mobileTabs={mobileTabs}
      primaryAction={{ href: "/admin/new", label: "Nuevo negocio", icon: "plus" }}
    >
      <FeedbackProvider>{children}</FeedbackProvider>
    </Shell>
  );
}
