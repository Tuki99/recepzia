// Ficha admin de una barbería: plan, precio, estado, límites, plantillas y baja.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead, Badge, Icon } from "@/components/ui";
import TenantAdminControls from "@/components/admin/TenantAdminControls";
import { quotaStatus } from "@/lib/quota";

export const dynamic = "force-dynamic";

export default async function TenantAdminPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { id } });
  if (!tenant) notFound();

  const [users, clients, bookings, barbers, activeStaff, usage] = await Promise.all([
    prisma.user.count({ where: { tenantId: id } }),
    prisma.client.count({ where: { tenantId: id } }),
    prisma.booking.count({ where: { tenantId: id } }),
    prisma.barber.count({ where: { tenantId: id } }),
    prisma.barber.count({ where: { tenantId: id, active: true } }),
    quotaStatus(tenant),
  ]);

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Recepzia · Flota"
        title={tenant.name}
        sub={
          <>
            <code style={{ fontSize: 12 }}>{tenant.slug}</code>
            {" · "}{barbers} profesionales · {clients} clientes · {bookings} citas · {users} usuarios
            {" · "}
            {tenant.waConnected ? <Badge color="success" size="sm">WhatsApp conectado</Badge> : <Badge color="warning" size="sm">WhatsApp pendiente</Badge>}
          </>
        }
        actions={
          <Link href="/admin" className="ruby-btn ruby-btn-ghost">
            <Icon name="arrow-left" size={15} /> Flota
          </Link>
        }
      />
      <TenantAdminControls
        tenant={{
          id: tenant.id,
          slug: tenant.slug,
          name: tenant.name,
          city: tenant.city,
          plan: tenant.plan,
          mrrCents: tenant.mrrCents,
          status: tenant.status,
          botDailyLimit: tenant.botDailyLimit,
          templates: tenant.templates,
          trialEndsAt: tenant.trialEndsAt ? tenant.trialEndsAt.toISOString().slice(0, 10) : null,
          founder: tenant.founder,
          setupFeeBilled: tenant.setupFeeBilled,
          staffCount: activeStaff,
          usage: { month: usage.month, used: usage.used },
        }}
      />
    </div>
  );
}
