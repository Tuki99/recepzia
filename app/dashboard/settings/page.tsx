import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead } from "@/components/ui";
import ChangePasswordForm from "@/components/settings/ChangePasswordForm";
import SettingsForm from "@/components/settings/SettingsForm";
import { quotaStatus } from "@/lib/quota";
import { planOf, eurCents, OVERAGE_CENTS, monthLabel } from "@/lib/plans";

const TABS = ["negocio", "recepcionista", "preferencias", "telegram", "cuenta"] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const { tab } = await searchParams;
  const usage = await quotaStatus(tenant);
  const plan = planOf(tenant.plan);
  const initialTab = (TABS as readonly string[]).includes(tab ?? "") ? (tab as (typeof TABS)[number]) : "negocio";

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Sistema" title="Ajustes" sub={`Configura tu negocio y cómo trabaja ${botName}`} />
      <section className="ruby-card" aria-label="Tu plan">
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Tu plan: {plan.label}</h2>
            <p className="ruby-card-sub">
              Conversaciones de {monthLabel(usage.month)}: <strong>{usage.used} de {usage.quota}</strong>.
              {" "}Una conversación es un cliente al que {botName} ha contestado, dentro de 24 h. Si te pasas no se corta nada: cada una de más cuesta {eurCents(OVERAGE_CENTS)} + IVA.
            </p>
          </div>
        </div>
      </section>
      <SettingsForm
        initialTab={initialTab}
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
          barberSeesAllCalendars: tenant.barberSeesAllCalendars,
          barberCanEditClients: tenant.barberCanEditClients,
          barberCanManageOwnSchedule: tenant.barberCanManageOwnSchedule,
          barberCanCreateBookings: tenant.barberCanCreateBookings,
          barberSeesClientPhones: tenant.barberSeesClientPhones,
          botName: tenant.botName,
          botTone: tenant.botTone,
          botGreeting: tenant.botGreeting,
          botPersona: tenant.botPersona,
          botSchedule: tenant.botSchedule,
          botClosedMessage: tenant.botClosedMessage,
          bookingMinLeadMin: tenant.bookingMinLeadMin,
          cancelWindowHours: tenant.cancelWindowHours,
          offerTtlMin: tenant.offerTtlMin,
          loyaltyEnabled: tenant.loyaltyEnabled,
          loyaltyTarget: tenant.loyaltyTarget,
          loyaltyReward: tenant.loyaltyReward,
          weeklyReportEnabled: tenant.weeklyReportEnabled,
          reviewEnabled: tenant.reviewEnabled,
          reviewUrl: tenant.reviewUrl,
          autoBlockAbuse: tenant.autoBlockAbuse,
          digestEnabled: tenant.digestEnabled,
          telegramLinked: !!tenant.telegramChatId,
          digestPhone: tenant.digestPhone,
          digestHour: tenant.digestHour,
          reminderHours: (() => { try { return (JSON.parse(tenant.reminderHours || "[]") as number[]).join(","); } catch { return "24,2"; } })(),
        }}
        cuenta={<ChangePasswordForm />}
      />
    </div>
  );
}
