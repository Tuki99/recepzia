import { requireTenantContext } from "@/lib/ctx";
import { buildNav } from "@/lib/nav";
import Shell from "@/components/layout/Shell";
import type { Role } from "@/lib/constants";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { session, tenant, db } = await requireTenantContext();
  const waUnread = await db.waConversation.aggregate({ _sum: { unread: true } });
  const { nav, mobileTabs } = buildNav(session.role as Role, { waUnread: waUnread._sum.unread || 0 });

  const brand = { ["--ruby" as string]: tenant.primaryColor, ["--gold" as string]: tenant.accentColor } as React.CSSProperties;

  return (
    <div style={brand}>
      <Shell
        shopName={tenant.name}
        user={{ name: session.name, email: session.email, role: session.role as Role }}
        nav={nav}
        mobileTabs={mobileTabs}
      >
        {children}
      </Shell>
    </div>
  );
}
