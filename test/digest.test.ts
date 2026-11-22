import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { buildDigest, runDailyDigest } from "@/lib/digest";

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.auditLog.deleteMany();
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

async function setup(extra: Record<string, unknown> = {}) {
  const t = await prisma.tenant.create({ data: { slug: "dg-" + Math.random().toString(36).slice(2), name: "Digest Bar", digestEnabled: true, digestPhone: "+34600840001", digestHour: 21, ...extra } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const cli = await prisma.client.create({ data: { tenantId: t.id, name: "C", phone: "+34600840002" } });
  return { t, barber, corte, cli };
}
// las 22:00 de Madrid en verano = 20:00Z
const NOW = new Date(new Date().setUTCHours(20, 5, 0, 0));

describe("buildDigest", () => {
  it("compone el resumen con citas, facturación y recuperados del día", async () => {
    const { t, barber, corte, cli } = await setup();
    const today = new Date(NOW);
    const mk = (status: string, fromWaitlist = false, hourUTC = 10) =>
      prisma.booking.create({ data: { tenantId: t.id, clientId: cli.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(new Date(today).setUTCHours(hourUTC, 0, 0, 0)), endAt: new Date(new Date(today).setUTCHours(hourUTC, 30, 0, 0)), status, fromWaitlist, priceCents: 1500 } });
    await mk("completed");
    await mk("completed", true, 11);
    await mk("no_show", false, 12);
    const text = await buildDigest(tenantDb(t.id), t.name, "Europe/Madrid", NOW);
    expect(text).toContain("Resumen de hoy en Digest Bar");
    expect(text).toContain("3 citas");
    expect(text).toContain("2 completadas");
    expect(text).toContain("no-show");
    expect(text).toMatch(/30[,.]?0?0? € facturados/); // 2 completadas x 15€ (formato de eur())
    expect(text).toContain("recuperó 1 hueco");
  });
});

describe("runDailyDigest", () => {
  it("envía cuando toca y NO duplica el mismo día (CAS)", async () => {
    const { t } = await setup();
    const tenant = (await prisma.tenant.findUnique({ where: { id: t.id } }))!;
    const first = await runDailyDigest(tenantDb(t.id), tenant, NOW);
    expect(first).toBe(true);
    const after = (await prisma.tenant.findUnique({ where: { id: t.id } }))!;
    const second = await runDailyDigest(tenantDb(t.id), after, NOW);
    expect(second).toBe(false); // ya enviado hoy
    expect(await prisma.auditLog.count({ where: { action: "digest.sent" } })).toBe(1);
  });

  it("no envía antes de la hora configurada ni con el toggle apagado", async () => {
    const { t } = await setup({ digestHour: 23 });
    const tenant = (await prisma.tenant.findUnique({ where: { id: t.id } }))!;
    expect(await runDailyDigest(tenantDb(t.id), tenant, NOW)).toBe(false); // 22:05 local < 23
    const { t: t2 } = await setup({ digestEnabled: false });
    const tenant2 = (await prisma.tenant.findUnique({ where: { id: t2.id } }))!;
    expect(await runDailyDigest(tenantDb(t2.id), tenant2, NOW)).toBe(false);
  });

  it("si el envío falla (ventana cerrada), audita digest.failed y no reintenta en bucle", async () => {
    const { t } = await setup({ waAccessToken: "fake", waPhoneNumberId: "123", waDriver: "meta" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 131047 } }), { status: 400 })));
    const tenant = (await prisma.tenant.findUnique({ where: { id: t.id } }))!;
    const res = await runDailyDigest(tenantDb(t.id), tenant, NOW);
    expect(res).toBe(false);
    expect(await prisma.auditLog.count({ where: { action: "digest.failed" } })).toBe(1);
    // el CAS ya reclamó el día: no se reintenta en el siguiente tick
    const after = (await prisma.tenant.findUnique({ where: { id: t.id } }))!;
    expect(await runDailyDigest(tenantDb(t.id), after, NOW)).toBe(false);
    expect(await prisma.auditLog.count({ where: { action: "digest.failed" } })).toBe(1);
  });
});
