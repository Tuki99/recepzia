import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead } from "@/components/ui";
import Inbox from "@/components/whatsapp/Inbox";

export default async function WhatsAppPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const { f } = await searchParams;
  return (
    <div className="ruby-screen rb-screen">
      <PageHead
        eyebrow={botName}
        title="Conversaciones"
        sub={tenant.waConnected ? `Lo que ${botName} habla con tus clientes por WhatsApp. Si un chat te necesita, contesta tú desde aquí.` : "Aún no hay WhatsApp conectado: los chats que ves son de prueba."}
      />
      <Inbox selectedId={null} filter={f} />
    </div>
  );
}
