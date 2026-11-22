import { requireTenantContext } from "@/lib/ctx";
import { buildNav } from "@/lib/nav";
import { getNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/db";
import Shell from "@/components/layout/Shell";
import { FeedbackProvider } from "@/components/ui/feedback";
import type { Role } from "@/lib/constants";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { session, tenant, db } = await requireTenantContext();
  const seesBusinessNotifications = session.role === "owner" || session.role === "admin";
  // Las conversaciones y el AuditLog son globales al negocio. Un barbero no
  // los consulta ni recibe un badge que revele actividad ajena.
  const [waUnread, notifications, waiting] = seesBusinessNotifications
    ? await Promise.all([
        db.waConversation.aggregate({ _sum: { unread: true } }),
        prisma.user
          .findUnique({ where: { id: session.sub }, select: { notifSeenAt: true } })
          .then((me) => getNotifications(tenant.id, me?.notifSeenAt ?? null)),
        db.waitlist.count({ where: { status: { in: ["waiting", "offered"] } } }),
      ])
    : [null, { items: [], unseenCount: 0 }, 0];
  const { nav, mobileTabs } = buildNav(
    session.role as Role,
    { waUnread: waUnread?._sum.unread || 0, waiting },
    tenant.vertical
  );

  return (
    <Shell
      shopName={tenant.name}
      user={{ name: session.name, email: session.email, role: session.role as Role }}
      nav={nav}
      mobileTabs={mobileTabs}
      notifications={notifications}
      showNotifications={seesBusinessNotifications}
      tz={tenant.timezone}
    >
      <FeedbackProvider>{children}</FeedbackProvider>
    </Shell>
  );
}
