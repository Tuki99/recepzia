import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { loyaltyConfig, stamps, nextVisitIsReward, accrueVisit } from "@/lib/loyalty";
import { updateClientCore, toggleClientVipCore } from "@/lib/clients";

describe("fidelidad: sellos (puro)", () => {
  it("stamps deriva de visits % target", () => {
    expect(stamps(0, 10)).toBe(0);
    expect(stamps(7, 10)).toBe(7);
    expect(stamps(10, 10)).toBe(0); // tarjeta completada → ciclo nuevo
    expect(stamps(23, 10)).toBe(3);
  });
  it("nextVisitIsReward en los bordes", () => {
    expect(nextVisitIsReward(9, 10)).toBe(true);
    expect(nextVisitIsReward(10, 10)).toBe(false);
    expect(nextVisitIsReward(19, 10)).toBe(true);
    expect(nextVisitIsReward(0, 10)).toBe(false);
  });
  it("loyaltyConfig clampa target inválido → disabled", () => {
    expect(loyaltyConfig({ loyaltyEnabled: true, loyaltyTarget: 1, loyaltyReward: "x" }).enabled).toBe(false);
    expect(loyaltyConfig({ loyaltyEnabled: true, loyaltyTarget: 10, loyaltyReward: "x" })).toEqual({ enabled: true, target: 10, reward: "x" });
  });
});

async function mkTenant(slug: string) {
  return prisma.tenant.create({ data: { slug: slug + Math.random().toString(36).slice(2, 7), name: "T" } });
}

beforeEach(async () => {
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("accrueVisit (BD)", () => {
  it("incrementa visitas, gasto y puntos (1/€) y fija lastVisitAt", async () => {
    const t = await mkTenant("acc-");
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "A", phone: "+34600770001", visits: 4 } });
    await accrueVisit(tenantDb(t.id), c.id, 1500);
    const after = await prisma.client.findUnique({ where: { id: c.id } });
    expect(after?.visits).toBe(5);
    expect(after?.totalSpentCents).toBe(1500);
    expect(after?.points).toBe(15);
    expect(after?.lastVisitAt).toBeTruthy();
  });
});

describe("updateClientCore", () => {
  it("actualiza campos, normaliza teléfono y guarda birthday date-only", async () => {
    const t = await mkTenant("upd-");
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "Viejo", phone: "+34600770010" } });
    const res = await updateClientCore(tenantDb(t.id), t.id, c.id, {
      name: "Nuevo Nombre", phone: "600 77 00 11", email: "", notes: "al 2 con degradado", birthday: "1990-05-10", preferredBarberId: b.id,
    });
    expect(res.ok).toBe(true);
    const after = await prisma.client.findUnique({ where: { id: c.id } });
    expect(after?.name).toBe("Nuevo Nombre");
    expect(after?.phone).toBe("+34600770011");
    expect(after?.notes).toBe("al 2 con degradado");
    expect(after?.birthday?.toISOString()).toBe("1990-05-10T00:00:00.000Z");
    expect(after?.preferredBarberId).toBe(b.id);
  });
  it("rechaza teléfono duplicado de OTRO cliente pero acepta el propio", async () => {
    const t = await mkTenant("dup-");
    await prisma.client.create({ data: { tenantId: t.id, name: "Otro", phone: "+34600770020" } });
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "Yo", phone: "+34600770021" } });
    const db = tenantDb(t.id);
    const clash = await updateClientCore(db, t.id, c.id, { name: "Yo", phone: "+34600770020" });
    expect(clash.ok).toBe(false);
    const same = await updateClientCore(db, t.id, c.id, { name: "Yo", phone: "+34600770021" });
    expect(same.ok).toBe(true);
  });
  it("rechaza preferredBarberId de otro tenant", async () => {
    const tA = await mkTenant("ba-");
    const tB = await mkTenant("bb-");
    const bB = await prisma.barber.create({ data: { tenantId: tB.id, name: "Ajena" } });
    const c = await prisma.client.create({ data: { tenantId: tA.id, name: "C", phone: "+34600770030" } });
    const res = await updateClientCore(tenantDb(tA.id), tA.id, c.id, { name: "C", phone: "+34600770030", preferredBarberId: bB.id });
    expect(res.ok).toBe(false);
  });
  it("aislamiento: con el db de un tenant no se edita el cliente de otro", async () => {
    const tA = await mkTenant("ia-");
    const tB = await mkTenant("ib-");
    const cB = await prisma.client.create({ data: { tenantId: tB.id, name: "DeB", phone: "+34600770040" } });
    const res = await updateClientCore(tenantDb(tA.id), tA.id, cB.id, { name: "Hackeado", phone: "+34600770041" });
    expect(res.ok).toBe(false); // findFirst scoped → "cliente no encontrado"
    expect((await prisma.client.findUnique({ where: { id: cB.id } }))?.name).toBe("DeB");
  });
});

describe("toggleClientVipCore", () => {
  it("alterna el VIP", async () => {
    const t = await mkTenant("vip-");
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "V", phone: "+34600770050" } });
    const db = tenantDb(t.id);
    expect((await toggleClientVipCore(db, c.id)).vip).toBe(true);
    expect((await toggleClientVipCore(db, c.id)).vip).toBe(false);
  });
});
