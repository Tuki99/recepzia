import { headers } from "next/headers";
import { requireTenantContext } from "@/lib/ctx";
import { PageHead, Avatar, Icon, Badge } from "@/components/ui";
import Simulator from "@/components/whatsapp/Simulator";
import WhatsAppConnect from "@/components/whatsapp/WhatsAppConnect";
import { fmtTime } from "@/lib/constants";

export default async function WhatsAppPage() {
  const { session, tenant, db } = await requireTenantContext();
  const canConnect = session.role === "owner" || session.role === "admin";
  const conversations = await db.waConversation.findMany({
    include: {
      client: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 20,
  });

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3030";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const webhookUrl = `${proto}://${host}/api/wa/webhook`;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Recepcionista"
        title="WhatsApp"
        sub="Conversaciones de Ruby con tus clientes · y un simulador para probarla"
      />

      {canConnect && (
        <WhatsAppConnect
          webhookUrl={webhookUrl}
          initial={{
            waDisplayPhone: tenant.waDisplayPhone,
            waPhoneNumberId: tenant.waPhoneNumberId || "",
            waVerifyToken: tenant.waVerifyToken,
            hasToken: !!tenant.waAccessToken,
            hasSecret: !!tenant.waAppSecret,
            waConnected: tenant.waConnected,
            waDriver: tenant.waDriver,
          }}
        />
      )}

      <div className="ruby-grid ruby-grid-12">
        <section className="ruby-card ruby-col-5">
          <div className="ruby-card-head">
            <div>
              <h2 className="ruby-card-title">Conversaciones</h2>
              <p className="ruby-card-sub">{conversations.length} chats</p>
            </div>
          </div>
          <div className="ruby-conv-list">
            {conversations.map((c) => {
              const last = c.messages[0];
              const name = c.client?.name || c.phone;
              return (
                <div key={c.id} className="ruby-conv">
                  <Avatar name={name} size={42} online={!c.botPaused} />
                  <div className="ruby-conv-main">
                    <div className="ruby-conv-top">
                      <span className="ruby-conv-name">{name}</span>
                      <span className="ruby-conv-time">{fmtTime(c.lastMessageAt)}</span>
                    </div>
                    <div className="ruby-conv-preview">
                      {last ? (last.direction === "out" ? "Ruby: " : "") + last.body.replace(/\*/g, "") : "Sin mensajes"}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    {c.unread > 0 && <span className="ruby-conv-unread">{c.unread}</span>}
                    {c.botPaused && <Badge color="warning" icon="pause" size="sm">Manual</Badge>}
                  </div>
                </div>
              );
            })}
            {conversations.length === 0 && (
              <div style={{ padding: 24, color: "var(--fg-2)", fontSize: 13, textAlign: "center" }}>
                Aún no hay conversaciones. Prueba el simulador 👉
              </div>
            )}
          </div>
        </section>

        <section className="ruby-col-7" style={{ display: "flex", flexDirection: "column" }}>
          <Simulator shopName={tenant.name} />
        </section>
      </div>
    </div>
  );
}
