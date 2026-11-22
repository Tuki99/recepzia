// Hilo de una conversación de WhatsApp con respuesta manual del negocio.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import ThreadComposer from "@/components/whatsapp/ThreadComposer";
import { renderRichText } from "@/lib/richtext";

const KIND_LABEL: Record<string, string> = { manual: "Tú", system: "Ruby · sistema", ai: "Ruby · IA" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, tenant } = await requireRoleInTenant("owner");
  const { id } = await params;
  const conv = await db.waConversation.findFirst({
    where: { id },
    include: { client: true, messages: { orderBy: { createdAt: "asc" }, take: 200 } },
  });
  if (!conv) notFound();

  // Entrar al hilo marca la conversación como leída.
  if (conv.unread > 0) await db.waConversation.updateMany({ where: { id }, data: { unread: 0 } });

  const name = conv.client?.name || conv.phone;
  const fmt = new Intl.DateTimeFormat("es-ES", { timeZone: tenant.timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Recepcionista"
        title={name}
        sub={
          <>
            {conv.phone} ·{" "}
            {conv.client ? (
              <Link href={`/dashboard/clients/${conv.client.id}`} className="ruby-linklike">
                ver ficha del cliente
              </Link>
            ) : (
              "sin ficha"
            )}
          </>
        }
        actions={
          <Link href="/dashboard/whatsapp" className="ruby-btn ruby-btn-ghost">
            <Icon name="arrow-left" size={15} /> Volver
          </Link>
        }
      />

      <section className="ruby-card ruby-thread-card" style={{ display: "flex", flexDirection: "column" }}>
        <div className="ruby-card-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar name={name} size={36} online={!conv.botPaused} />
            <div>
              <h2 className="ruby-card-title">{name}</h2>
              <p className="ruby-card-sub">{conv.messages.length} mensajes</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {conv.client?.blocked && <Badge color="danger" icon="x" size="sm">Bloqueado</Badge>}
            {conv.botPaused ? <Badge color="warning" icon="pause" size="sm">Manual</Badge> : <Badge color="success" size="sm">Bot activo</Badge>}
          </div>
        </div>

        <div className="ruby-thread-scroll">
          {conv.messages.map((m) => {
            const mine = m.direction === "out";
            return (
              <div key={m.id} className={`ruby-bubble-row${mine ? " is-mine" : ""}`}>
                <div className={`ruby-bubble${mine ? " is-mine" : ""}`}>
                  <div>{renderRichText(m.body)}</div>
                  <div className="ruby-bubble-meta">
                    {mine ? `${KIND_LABEL[m.kind] || "Ruby"} · ` : ""}{fmt.format(m.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}
          {conv.messages.length === 0 && (
            <EmptyState compact image={null} icon="chat" title="Sin mensajes todavía">
              Puedes escribirle tú desde aquí; llegará a su WhatsApp.
            </EmptyState>
          )}
        </div>

        <ThreadComposer conversationId={conv.id} botPaused={conv.botPaused} />
      </section>
    </div>
  );
}
