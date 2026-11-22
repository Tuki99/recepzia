import { requireTenantContext } from "@/lib/ctx";
import { EmptyState, PageHead } from "@/components/ui";
import AssistantChat from "@/components/assistant/AssistantChat";
import { availableProviders, resolveProvider } from "@/lib/ai/llm";

export default async function AsistentePage() {
  const { session, tenant, db } = await requireTenantContext();
  const isBarber = session.role === "barber";
  const barber = isBarber && session.barberId
    ? await db.barber.findFirst({ where: { id: session.barberId, active: true }, select: { name: true } })
    : null;

  if (isBarber && !barber) {
    return (
      <div className="ruby-screen">
        <PageHead eyebrow="Asistente" title="Tu asistente de jornada" sub="Acceso pendiente de vincular" />
        <div className="ruby-card">
          <EmptyState image={null} icon="user" title="Falta vincular tu perfil">
            El dueño debe asociar este acceso con tu ficha de profesional antes de que puedas consultar tu agenda desde el asistente.
          </EmptyState>
        </div>
      </div>
    );
  }

  // Solo proveedores con clave configurada: elegir uno "sin clave" solo
  // producía respuestas degradadas que parecían un asistente roto.
  const providers = availableProviders().filter((p) => p.ready);
  const current = resolveProvider();
  const defaultProvider = providers.some((p) => p.id === current) ? current : (providers[0]?.id || current);
  const anyReady = providers.length > 0;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow={isBarber ? "Tu jornada" : "Inteligencia"}
        title={isBarber ? "Asistente de jornada" : "Asistente"}
        sub={isBarber ? "Tu agenda, huecos, servicios y clientes propios · consulta segura" : "Pregúntale por tu negocio o pídele cambios: te los propone y tú confirmas"}
      />
      <AssistantChat
        shopName={tenant.name}
        providers={providers}
        defaultProvider={defaultProvider}
        anyReady={anyReady}
        mode={isBarber ? "barber" : "owner"}
        barberName={barber?.name}
        // Elegir proveedor de IA es una herramienta interna de Recepzia: el
        // dueño de la barbería no tiene por qué ver "Claude/OpenAI/Ollama".
        allowProviderSelection={session.role === "admin"}
      />
    </div>
  );
}
