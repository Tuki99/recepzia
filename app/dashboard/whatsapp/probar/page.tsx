// Probar a Ruby: el simulador (habla como un cliente) y la conexión de WhatsApp.
import { headers } from "next/headers";
import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { PageHead } from "@/components/ui";
import Simulator from "@/components/whatsapp/Simulator";
import WhatsAppConnect from "@/components/whatsapp/WhatsAppConnect";

export default async function ProbarRubyPage() {
  const { session, tenant, db } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const canConnect = session.role === "owner" || session.role === "admin";

  // El simulador puede hablar como quien espera hueco: así se ve en vivo cómo
  // le llega la oferta cuando otro cliente cancela. SOLO sin WhatsApp
  // conectado (la demo): con un número real, las respuestas del bot le
  // llegarían de verdad a ese cliente.
  const waiting = tenant.waConnected
    ? []
    : await db.waitlist.findMany({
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
        eyebrow={botName}
        title={`Probar a ${botName}`}
        sub="Escríbele como si fueras un cliente: reserva, cambia o cancela. Las citas que cierre aparecen de verdad en tu agenda."
      />
      <div className="rb-try">
        <section className="rb-try-sim">
          <Simulator shopName={tenant.name} personas={personas} />
        </section>
        {canConnect && (
          <section className="rb-try-connect">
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
          </section>
        )}
      </div>
    </div>
  );
}
