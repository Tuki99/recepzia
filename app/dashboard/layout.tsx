import { requireTenantContext } from "@/lib/ctx";
import { buildNav } from "@/lib/nav";
import { getNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/db";
import Shell from "@/components/layout/Shell";
import { FeedbackProvider } from "@/components/ui/feedback";
import type { Role } from "@/lib/constants";
import { trialBanner } from "@/lib/trial";
import { tenantPerms } from "@/lib/rbac";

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
  const canCreate = tenantPerms(tenant, session.role as Role).canCreateBookings;
  const { nav, mobileTabs, accountItems } = buildNav(
    session.role as Role,
    { waUnread: waUnread?._sum.unread || 0, waiting, canCreate },
    tenant.vertical
  );

  const banner = session.role === "barber" ? null : trialBanner(tenant);

  return (
    <Shell
      shopName={tenant.name}
      user={{ name: session.name, email: session.email, role: session.role as Role }}
      nav={nav}
      mobileTabs={mobileTabs}
      accountItems={accountItems}
      hidePrimaryAction={!canCreate}
      notifications={notifications}
      showNotifications={seesBusinessNotifications}
      tz={tenant.timezone}
    >
      {banner && (
        <div className={`ruby-trial-banner is-${banner.tone}`} role="status">
          <span>{banner.text}</span>
          <span className="ruby-trial-contact">hola@recepzia.com · 611 43 91 61</span>
        </div>
      )}
      <FeedbackProvider>{children}</FeedbackProvider>
    </Shell>
  );
}
