import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { buildBotPrompts } from "@/lib/bot/prompt";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "bp-" + Math.random().toString(36).slice(2), name: "Barbería Agenda", timezone: "Europe/Madrid" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Lucía Martín" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Pedro Vega", phone: "+34600780101" } });
  const book = (startAt: Date, status: string) =>
    prisma.booking.create({ data: { tenantId: t.id, clientId: client.id, barberId: barber.id, serviceId: corte.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60000), status } });
  return { t, client, book };
}

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("citas reales del cliente en el prompt del bot", () => {
  it("incluye sus citas futuras confirmadas o pendientes, y no las canceladas ni pasadas", async () => {
    const { t, client, book } = await setup();
    const day = 24 * 3600 * 1000;
    await book(new Date(Date.now() + day), "confirmed");
    await book(new Date(Date.now() + 2 * day), "cancelled");
    await book(new Date(Date.now() - day), "confirmed");
    const p = await buildBotPrompts(t.id, tenantDb(t.id), { id: client.id, name: client.name });
    expect(p?.volatileSystem).toContain("Citas próximas de este cliente (dato REAL");
    expect(p?.volatileSystem).toContain("Corte con Lucía");
    expect(p?.volatileSystem.match(/Corte con Lucía/g)?.length).toBe(1);
  });

  it("sin citas: lo dice explícitamente", async () => {
    const { t, client } = await setup();
    const p = await buildBotPrompts(t.id, tenantDb(t.id), { id: client.id, name: client.name });
    expect(p?.volatileSystem).toContain("ninguna en la agenda");
  });

  it("cliente sin ficha: sin bloque de citas", async () => {
    const { t } = await setup();
    const p = await buildBotPrompts(t.id, tenantDb(t.id), null);
    expect(p?.volatileSystem).not.toContain("Citas próximas");
  });
});
