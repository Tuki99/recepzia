import { requireTenantContext } from "@/lib/ctx";
import { buildNav } from "@/lib/nav";
import { getNotifications } from "@/lib/notifications";
import { prisma } from "@/lib/db";
import Shell from "@/components/layout/Shell";
import { FeedbackProvider } from "@/components/ui/feedback";
import { BotNameProvider } from "@/components/BotName";
import type { Role } from "@/lib/constants";
import { trialBanner } from "@/lib/trial";
import { quotaStatus, quotaBanner } from "@/lib/quota";
import { tenantPerms } from "@/lib/rbac";
import { botNameOf } from "@/lib/receptionist";
import { verticalOf } from "@/lib/vertical";
import { ymdInTz, dayBoundsTz } from "@/lib/dates";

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
  // Cifras del menú: citas de hoy (las suyas, si es barbero) y clientes.
  const isBarber = session.role === "barber";
  const today = dayBoundsTz(ymdInTz(new Date(), tenant.timezone), tenant.timezone);
  const [todayCount, clientCount] = await Promise.all([
    db.booking.count({ where: { startAt: { gte: today.start, lt: today.end }, status: { not: "cancelled" }, ...(isBarber ? { barberId: session.barberId || "__sin_vincular__" } : {}) } }),
    isBarber ? Promise.resolve(undefined) : db.client.count(),
  ]);
  const botName = botNameOf(tenant);
  const sector = verticalOf(tenant);
  const rubyStatus = isBarber
    ? undefined
    : tenant.waConnected
      ? { on: true, label: `${botName} atendiendo`, detail: tenant.waDisplayPhone ? `WhatsApp ${tenant.waDisplayPhone}` : "WhatsApp conectado", href: "/dashboard/whatsapp" }
      : { on: false, label: `${botName} sin WhatsApp`, detail: "Conecta tu número para que conteste", href: "/dashboard/whatsapp/probar" };
  const canCreate = tenantPerms(tenant, session.role as Role).canCreateBookings;
  const { nav, mobileTabs, accountItems } = buildNav(
    session.role as Role,
    { waUnread: waUnread?._sum.unread || 0, waiting, canCreate, todayCount, clientCount, botName },
    tenant.vertical
  );

  const banner = session.role === "barber" ? null : trialBanner(tenant);
  // Cupo del plan: aviso al dueño al 80 % y al 100 % (nunca se corta el servicio).
  const quota = session.role === "barber" ? null : quotaBanner(await quotaStatus(tenant));

  return (
    <BotNameProvider name={botName} sector={{ key: sector.key, staffSingular: sector.staffSingular, staffPlural: sector.staffPlural }}>
    <Shell
      shopName={tenant.name}
      user={{ name: session.name, email: session.email, role: session.role as Role }}
      nav={nav}
      mobileTabs={mobileTabs}
      accountItems={accountItems}
      hidePrimaryAction={!canCreate}
      rubyStatus={rubyStatus}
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
      {quota && (
        <div className={`ruby-trial-banner is-${quota.tone}`} role="status">
          <span>{quota.text}</span>
          <span className="ruby-trial-contact">hola@recepzia.com · 611 43 91 61</span>
        </div>
      )}
      <FeedbackProvider>{children}</FeedbackProvider>
    </Shell>
    </BotNameProvider>
  );
}
