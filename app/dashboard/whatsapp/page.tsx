import Link from "next/link";
import { headers } from "next/headers";
import { requireRoleInTenant } from "@/lib/ctx";
import { PageHead, Avatar, Icon, Badge, EmptyState } from "@/components/ui";
import Simulator from "@/components/whatsapp/Simulator";
import WhatsAppConnect from "@/components/whatsapp/WhatsAppConnect";
import { fmtTime } from "@/lib/constants";

export default async function WhatsAppPage() {
  const { session, tenant, db } = await requireRoleInTenant("owner");
  const canConnect = session.role === "owner" || session.role === "admin";
  const conversations = await db.waConversation.findMany({
    include: {
      client: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 20,
  });

  // El simulador puede hablar como quien espera hueco: así se ve en vivo cómo
  // le llega la oferta cuando otro cliente cancela. SOLO sin WhatsApp
  // conectado (la demo): con un número real, las respuestas del bot le
  // llegarían de verdad a ese cliente.
  const waiting = tenant.waConnected ? [] : await db.waitlist.findMany({
    where: { status: { in: ["waiting", "offered"] } },
    include: { client: { select: { name: true, phone: true } } },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: 5,
  });
  const personas = [
    { label: "Cliente nuevo (prueba)", phone: "+34600111222" },
    ...waiting.map((w) => ({ label: `${w.client.name} · en lista de espera`, phone: w.client.phone })),
  ];

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3030";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const webhookUrl = `${proto}://${host}/api/wa/webhook`;

  return (
    <div className="ruby-screen">
      <PageHead
        eyebrow="Ruby"
        title="Conversaciones"
        sub={`${conversations.length} ${conversations.length === 1 ? "chat" : "chats"}${conversations.filter((c) => c.unread > 0).length ? ` · ${conversations.filter((c) => c.unread > 0).length} con mensajes sin leer` : ""} · y un simulador para probar a Ruby`}
      />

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
                <Link key={c.id} href={`/dashboard/whatsapp/${c.id}`} className="ruby-conv" style={{ textDecoration: "none", color: "inherit" }}>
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
                </Link>
              );
            })}
            {conversations.length === 0 && (
              <EmptyState compact image={null} icon="whatsapp" title="Aún no hay conversaciones">
                Cuando un cliente escriba a tu WhatsApp aparecerá aquí. Mientras tanto, prueba a Ruby en el simulador. 👉
              </EmptyState>
            )}
          </div>
        </section>

        <section className="ruby-col-7" style={{ display: "flex", flexDirection: "column" }}>
          <Simulator shopName={tenant.name} personas={personas} />
        </section>
      </div>

      <div className="ruby-wa-tech">
{canConnect && (
          <div className="ruby-wa-connect">
          <WhatsAppConnect
            technical={session.role === "admin"}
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
          </div>
        )}
  
  
      </div>
    </div>
  );
}
