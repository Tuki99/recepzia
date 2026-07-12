import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead } from "@/components/ui";
import AssistantChat from "@/components/assistant/AssistantChat";
import { availableProviders, resolveProvider } from "@/lib/ai/llm";

export default async function AsistentePage() {
  const { session, tenant } = await requireRoleInTenant("owner");
  const providers = availableProviders();
  const current = resolveProvider();
  const anyReady = providers.some((p) => p.ready);

  return (
    <div className="ruby-screen">
      <PageHead eyebrow="Inteligencia" title="Asistente" sub="Pregunta o da órdenes sobre tu barbería · datos en tiempo real" />
      <AssistantChat
        shopName={tenant.name}
        providers={providers}
        defaultProvider={current}
        anyReady={anyReady}
        canAct={session.role === "owner" || session.role === "admin"}
      />
    </div>
  );
}
