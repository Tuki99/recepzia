// Un chat abierto: en el PC, con la lista al lado; en el móvil, a pantalla completa.
import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead } from "@/components/ui";
import Inbox from "@/components/whatsapp/Inbox";

export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ f?: string }> }) {
  const { tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const [{ id }, { f }] = await Promise.all([params, searchParams]);
  return (
    <div className="ruby-screen rb-screen has-thread">
      <PageHead
        eyebrow={botName}
        title="Conversaciones"
        sub={tenant.waConnected ? `Lo que ${botName} habla con tus clientes por WhatsApp. Si un chat te necesita, contesta tú desde aquí.` : "Aún no hay WhatsApp conectado: los chats que ves son de prueba."}
      />
      <Inbox selectedId={id} filter={f} />
    </div>
  );
}
