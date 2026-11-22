import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { buildBotPrompts } from "@/lib/bot/prompt";

async function setup(loyalty: { enabled: boolean; target?: number; reward?: string }, visits: number) {
  const t = await prisma.tenant.create({
    data: {
      slug: "lp-" + Math.random().toString(36).slice(2),
      name: "Barbería Sellos",
      loyaltyEnabled: loyalty.enabled,
      loyaltyTarget: loyalty.target ?? 10,
      loyaltyReward: loyalty.reward ?? "Corte gratis",
    },
  });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Luis Vega", phone: "+34600780001", visits } });
  return { t, client };
}

beforeEach(async () => {
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("fidelidad en el prompt del bot", () => {
  it("visits=9/10: volatileSystem lleva 9/10 y el aviso de premio; el system explica el programa", async () => {
    const { t, client } = await setup({ enabled: true, target: 10, reward: "Corte gratis" }, 9);
    const p = await buildBotPrompts(t.id, tenantDb(t.id), { id: client.id, name: client.name });
    expect(p?.system).toContain("PROGRAMA DE FIDELIDAD");
    expect(p?.system).toContain("10 visitas");
    expect(p?.volatileSystem).toContain("9/10");
    expect(p?.volatileSystem).toContain("PRÓXIMA visita completa la tarjeta");
  });

  it("visits=3/10: sellos sin aviso de premio", async () => {
    const { t, client } = await setup({ enabled: true }, 3);
    const p = await buildBotPrompts(t.id, tenantDb(t.id), { id: client.id, name: client.name });
    expect(p?.volatileSystem).toContain("3/10");
    expect(p?.volatileSystem).not.toContain("PRÓXIMA visita completa");
  });

  it("programa desactivado: ni el system ni el volatile mencionan la fidelidad", async () => {
    const { t, client } = await setup({ enabled: false }, 9);
    const p = await buildBotPrompts(t.id, tenantDb(t.id), { id: client.id, name: client.name });
    expect(p?.system).not.toContain("PROGRAMA DE FIDELIDAD");
    expect(p?.volatileSystem).not.toContain("sellos");
  });

  it("cliente sin ficha: sin bloque de fidelidad aunque el programa esté activo", async () => {
    const { t } = await setup({ enabled: true }, 0);
    const p = await buildBotPrompts(t.id, tenantDb(t.id), null);
    expect(p?.volatileSystem).not.toContain("sellos");
    expect(p?.system).toContain("PROGRAMA DE FIDELIDAD"); // el programa sí se explica en general
  });
});
