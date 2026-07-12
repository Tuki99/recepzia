import { requireAdmin } from "@/lib/ctx";
import { prisma } from "@/lib/db";
import { PageHead } from "@/components/ui";
import SignatureForm from "@/components/settings/SignatureForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdmin();
  const user = await prisma.user.findUnique({ where: { id: session.sub } });

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Orquestador"
        title="Ajustes"
        sub="Tu firma y remitente para los correos de captación"
      />
      <SignatureForm
        initial={{
          signatureHtml: user?.signatureHtml || "",
          senderName: user?.senderName || session.name || "",
          senderRole: user?.senderRole || "",
          replyTo: user?.replyTo || "",
          email: session.email || "",
        }}
      />
    </div>
  );
}
