import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead } from "@/components/ui";
import SettingsForm from "@/components/settings/SettingsForm";

export default async function SettingsPage() {
  const { tenant } = await requireRoleInTenant("owner");

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Sistema" title="Ajustes" sub="Configura tu barbería y cómo trabaja Ruby" />
      <SettingsForm
        initial={{
          name: tenant.name,
          tagline: tenant.tagline,
          phone: tenant.phone,
          address: tenant.address,
          city: tenant.city,
          primaryColor: tenant.primaryColor,
          accentColor: tenant.accentColor,
          waitlistEnabled: tenant.waitlistEnabled,
          depositEnabled: tenant.depositEnabled,
          barberSeesRevenue: tenant.barberSeesRevenue,
        }}
      />
    </div>
  );
}
