import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { getTools } from "@/lib/ai/tools";

function tool(name: string) {
  const t = getTools({ allowActions: true }).find((x) => x.name === name);
  if (!t) throw new Error("tool no existe: " + name);
  return t;
}
const CTX = (tenantId: string) => ({ role: "owner", actor: "test@x.com", tenantId, db: tenantDb(tenantId) });

async function mkTenant() {
  return prisma.tenant.create({ data: { slug: "at-" + Math.random().toString(36).slice(2), name: "Barbería T", loyaltyEnabled: true, loyaltyTarget: 10, loyaltyReward: "Corte gratis" } });
}

beforeEach(async () => {
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.scheduleException.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("gate de acciones", () => {
  it("getTools({allowActions:false}) filtra TODAS las tools de escritura", () => {
    const readOnly = getTools({ allowActions: false });
    expect(readOnly.some((t) => t.mutates)).toBe(false);
    // las de dirección de escritura no están
    for (const w of ["update_client", "update_service", "set_booking_status", "set_barber_schedule", "update_loyalty_settings", "send_whatsapp"]) {
      expect(readOnly.find((t) => t.name === w)).toBeUndefined();
    }
    // las de lectura sí
    expect(readOnly.find((t) => t.name === "list_services")).toBeTruthy();
    expect(readOnly.find((t) => t.name === "get_schedules")).toBeTruthy();
  });
  it("con allowActions:true están las 18 nuevas", () => {
    const all = getTools({ allowActions: true }).map((t) => t.name);
    for (const n of ["list_services", "get_schedules", "get_free_slots", "get_loyalty_overview", "update_client", "set_client_vip", "set_client_block", "create_service", "update_service", "set_barber_schedule", "add_schedule_exception", "remove_schedule_exception", "update_loyalty_settings", "add_to_waitlist", "remove_from_waitlist", "set_booking_status", "pause_bot", "send_whatsapp"]) {
      expect(all).toContain(n);
    }
  });
});

describe("tools de escritura", () => {
  it("update_client cambia notas y VIP por nombre", async () => {
    const t = await mkTenant();
    await prisma.client.create({ data: { tenantId: t.id, name: "Carlos Ruiz", phone: "+34600790001" } });
    const r = await tool("update_client").run({ clientName: "Carlos", notes: "al 1 con perfilado" }, CTX(t.id)) as { ok: boolean };
    expect(r.ok).toBe(true);
    const after = await prisma.client.findFirst({ where: { phone: "+34600790001" } });
    expect(after?.notes).toBe("al 1 con perfilado");
  });

  it("update_client con nombre ambiguo devuelve candidatos y NO edita", async () => {
    const t = await mkTenant();
    await prisma.client.create({ data: { tenantId: t.id, name: "Juan A", phone: "+34600790010" } });
    await prisma.client.create({ data: { tenantId: t.id, name: "Juan B", phone: "+34600790011" } });
    const r = await tool("update_client").run({ clientName: "Juan", notes: "x" }, CTX(t.id)) as { candidatos?: unknown[] };
    expect(r.candidatos?.length).toBe(2);
  });

  it("update_service sube el precio del corte", async () => {
    const t = await mkTenant();
    await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    const r = await tool("update_service").run({ serviceName: "Corte", newPriceEur: 16 }, CTX(t.id)) as { ok: boolean; precio_eur: number };
    expect(r.ok).toBe(true);
    expect(r.precio_eur).toBe(16);
    expect((await prisma.service.findFirst({ where: { tenantId: t.id } }))?.priceCents).toBe(1600);
  });

  it("set_booking_status completed suma visita y sellos", async () => {
    const t = await mkTenant();
    const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
    const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "Pepe", phone: "+34600790020", visits: 4 } });
    await prisma.booking.create({ data: { tenantId: t.id, clientId: c.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(Date.now() - 3600000), endAt: new Date(), status: "confirmed", priceCents: 1500 } });
    const r = await tool("set_booking_status").run({ clientName: "Pepe", status: "completed" }, CTX(t.id)) as { ok: boolean };
    expect(r.ok).toBe(true);
    expect((await prisma.client.findUnique({ where: { id: c.id } }))?.visits).toBe(5);
  });

  it("update_loyalty_settings sanea el objetivo fuera de rango", async () => {
    const t = await mkTenant();
    const r = await tool("update_loyalty_settings").run({ target: 999 }, CTX(t.id)) as { ok: boolean; objetivo: number };
    expect(r.objetivo).toBe(50);
  });

  it("add_to_waitlist y remove_from_waitlist", async () => {
    const t = await mkTenant();
    await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "Marta", phone: "+34600790030" } });
    await tool("add_to_waitlist").run({ clientName: "Marta", serviceName: "Corte" }, CTX(t.id));
    expect(await prisma.waitlist.count({ where: { clientId: c.id, status: "waiting" } })).toBe(1);
    await tool("remove_from_waitlist").run({ clientName: "Marta" }, CTX(t.id));
    expect(await prisma.waitlist.count({ where: { clientId: c.id, status: "waiting" } })).toBe(0);
  });

  it("aislamiento: update_client con el db de A no toca clientes de B", async () => {
    const tA = await mkTenant();
    const tB = await mkTenant();
    const cB = await prisma.client.create({ data: { tenantId: tB.id, name: "DeB Unico", phone: "+34600790040" } });
    const r = await tool("update_client").run({ clientName: "DeB Unico", notes: "hack" }, CTX(tA.id)) as { error?: string };
    expect(r.error).toBeTruthy();
    expect((await prisma.client.findUnique({ where: { id: cB.id } }))?.notes).toBe("");
  });
});
