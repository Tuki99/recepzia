import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { deleteClientCore } from "@/lib/clients";
import { getNotifications } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

beforeEach(async () => {
  await prisma.auditLog.deleteMany();
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "dn-" + Math.random().toString(36).slice(2), name: "T" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  return { t, barber, corte };
}

describe("deleteClientCore", () => {
  it("borra ficha, citas, esperas y conversaciones — y nada del resto", async () => {
    const { t, barber, corte } = await setup();
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "Borrable", phone: "+34600820001" } });
    const otro = await prisma.client.create({ data: { tenantId: t.id, name: "Otro", phone: "+34600820002" } });
    await prisma.booking.create({ data: { tenantId: t.id, clientId: c.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(), endAt: new Date(Date.now() + 1800000), status: "completed" } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c.id, serviceId: corte.id, desiredFrom: new Date(), desiredTo: new Date(Date.now() + 86400000), status: "waiting" } });
    const conv = await prisma.waConversation.create({ data: { tenantId: t.id, phone: c.phone, clientId: c.id, state: "IDLE", context: "{}" } });
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola" } });
    const bOtro = await prisma.booking.create({ data: { tenantId: t.id, clientId: otro.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(), endAt: new Date(Date.now() + 1800000), status: "confirmed" } });

    const res = await deleteClientCore(tenantDb(t.id), c.id);
    expect(res.ok).toBe(true);
    expect(await prisma.client.findUnique({ where: { id: c.id } })).toBeNull();
    expect(await prisma.booking.count({ where: { clientId: c.id } })).toBe(0);
    expect(await prisma.waitlist.count({ where: { clientId: c.id } })).toBe(0);
    expect(await prisma.waConversation.count({ where: { id: conv.id } })).toBe(0);
    // lo del resto sigue intacto
    expect(await prisma.client.findUnique({ where: { id: otro.id } })).not.toBeNull();
    expect(await prisma.booking.findUnique({ where: { id: bOtro.id } })).not.toBeNull();
  });

  it("aislamiento: no borra clientes de otro tenant", async () => {
    const { t } = await setup();
    const t2 = await prisma.tenant.create({ data: { slug: "dn2-" + Math.random().toString(36).slice(2), name: "T2" } });
    const ajeno = await prisma.client.create({ data: { tenantId: t2.id, name: "Ajeno", phone: "+34600820003" } });
    const res = await deleteClientCore(tenantDb(t.id), ajeno.id);
    expect(res.ok).toBe(false);
    expect(await prisma.client.findUnique({ where: { id: ajeno.id } })).not.toBeNull();
  });
});

describe("getNotifications", () => {
  it("mapea solo las acciones notificables, corta por seenAt y cuenta no-vistas", async () => {
    const { t } = await setup();
    const past = new Date(Date.now() - 3600000);
    await logAudit({ tenantId: t.id, action: "booking.created", summary: "Cita por WhatsApp (IA) · Corte con Ana · 10:00", createdAt: past });
    await logAudit({ tenantId: t.id, action: "cron.run", summary: "ruido que no notifica", createdAt: past });
    await logAudit({ tenantId: t.id, action: "gap.filled", summary: "Hueco recuperado · Luis · 17:00" });
    await logAudit({ tenantId: t.id, action: "bot.paused", summary: "Paso a humano (IA) · Cliente frustrado" });

    const seenAt = new Date(Date.now() - 1800000); // vio hace 30 min
    const { items, unseenCount } = await getNotifications(t.id, seenAt);
    expect(items.length).toBe(3); // cron.run fuera
    expect(unseenCount).toBe(2); // gap.filled y bot.paused posteriores a seenAt
    expect(items.some((i) => i.text.includes("Hueco recuperado"))).toBe(true);
    expect(items.some((i) => i.text.includes("atención humana"))).toBe(true);
    // sin seenAt, todo es no-visto
    const all = await getNotifications(t.id, null);
    expect(all.unseenCount).toBe(3);
  });
});
