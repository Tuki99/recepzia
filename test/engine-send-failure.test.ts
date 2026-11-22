import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";

async function setup() {
  const t = await prisma.tenant.create({
    data: { slug: "sf-" + Math.random().toString(36).slice(2), name: "t", waDriver: "meta", waAccessToken: "fake", waPhoneNumberId: "123" },
  });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
  return { t, barber, service };
}

beforeEach(async () => {
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.restoreAllMocks());

describe("handleIncomingMessage no se cae si el envío real a Meta falla a mitad de un turno", () => {
  it("sendWa lanzando dentro de say() no revienta handleIncomingMessage (D1 ahora puede lanzar; say() debe contenerlo)", async () => {
    const { t } = await setup();
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 131047 } }), { status: 400 })) as unknown as typeof fetch;

    // El saludo (turno IDLE por defecto) llama a say() al menos una vez —
    // si say() no atrapara el fallo de sendWa, esto lanzaría y el webhook
    // real perdería el resto del procesamiento de ese mensaje.
    const result = await handleIncomingMessage(t.id, "+34600900001", "hola");
    expect(result.replies.length).toBeGreaterThan(0);
  });
});
