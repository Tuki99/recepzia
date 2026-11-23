import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead } from "@/components/ui";
import TwoFactorSetup from "./TwoFactorSetup";

export const dynamic = "force-dynamic";

/** Seguridad de la cuenta de admin: verificación en dos pasos. */
export default async function SeguridadPage() {
  const session = await requireAdmin();
  const u = await prisma.user.findUnique({ where: { id: session.sub }, select: { totpEnabledAt: true, email: true } });
  const enabledAt = u?.totpEnabledAt ? new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "Europe/Madrid" }).format(u.totpEnabledAt) : null;
  return (
    <div className="ruby-screen sg">
      <PageHead
        eyebrow="Tu cuenta"
        title="Seguridad"
        sub="Tu cuenta abre todas las barberías: protégela con un código del móvil además de la contraseña."
      />
      <TwoFactorSetup enabledAt={enabledAt} account={u?.email ?? ""} />
    </div>
  );
}
