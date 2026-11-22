import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { closePastBookings, AUTO_COMPLETE_GRACE_MIN, AUTO_COMPLETE_MAX_AGE_DAYS } from "@/lib/cron";

// La BD de test es compartida entre ficheros: dejar citas vivas rompe los
// deleteMany() de servicios/barberos de otros tests (clave foránea).
const created: string[] = [];
afterEach(async () => {
  const where = { tenantId: { in: created.splice(0) } };
  await prisma.booking.deleteMany({ where });
  await prisma.auditLog.deleteMany({ where });
  await prisma.client.deleteMany({ where });
  await prisma.service.deleteMany({ where });
  await prisma.barber.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: where.tenantId } });
});

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "close-" + Math.random().toString(36).slice(2), name: "t" } });
  created.push(t.id);
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente", phone: "+34600500001" } });
  return { t, barber, service, client };
}

function mk(s: Awaited<ReturnType<typeof setup>>, endAt: Date, status: string) {
  return prisma.booking.create({
    data: {
      tenantId: s.t.id, barberId: s.barber.id, serviceId: s.service.id, clientId: s.client.id,
      startAt: new Date(endAt.getTime() - 30 * 60000), endAt, status, priceCents: 1500,
    },
  });
}

describe("closePastBookings", () => {
  const now = new Date("2030-07-15T20:00:00.000Z");
  const grace = AUTO_COMPLETE_GRACE_MIN * 60000;

  it("completa solo las confirmadas cuyo fin pasó hace más del margen, y suma la visita", async () => {
    const s = await setup();
    const old = await mk(s, new Date(now.getTime() - grace - 60000), "confirmed");
    const recent = await mk(s, new Date(now.getTime() - grace + 60000), "confirmed");
    const pending = await mk(s, new Date(now.getTime() - 2 * grace), "pending");
    const future = await mk(s, new Date(now.getTime() + 3600000), "confirmed");

    const closed = await closePastBookings(tenantDb(s.t.id), s.t, now);
    expect(closed).toBe(1);

    const byId = async (id: string) => (await prisma.booking.findUniqueOrThrow({ where: { id } })).status;
    expect(await byId(old.id)).toBe("completed");
    expect(await byId(recent.id)).toBe("confirmed"); // aún dentro del margen
    expect(await byId(pending.id)).toBe("pending"); // no sabemos si vino
    expect(await byId(future.id)).toBe("confirmed");

    const c = await prisma.client.findUniqueOrThrow({ where: { id: s.client.id } });
    expect(c.visits).toBe(1);
    expect(c.totalSpentCents).toBe(1500);
  });

  it("no toca confirmadas antiguas (histórico): no infla la fidelidad", async () => {
    const s = await setup();
    const ancient = await mk(s, new Date(now.getTime() - (AUTO_COMPLETE_MAX_AGE_DAYS + 1) * 86400000), "confirmed");
    expect(await closePastBookings(tenantDb(s.t.id), s.t, now)).toBe(0);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: ancient.id } })).status).toBe("confirmed");
    expect((await prisma.client.findUniqueOrThrow({ where: { id: s.client.id } })).visits).toBe(0);
  });

  it("es idempotente: una segunda pasada no vuelve a sumar visitas", async () => {
    const s = await setup();
    await mk(s, new Date(now.getTime() - 2 * grace), "confirmed");
    expect(await closePastBookings(tenantDb(s.t.id), s.t, now)).toBe(1);
    expect(await closePastBookings(tenantDb(s.t.id), s.t, now)).toBe(0);
    const c = await prisma.client.findUniqueOrThrow({ where: { id: s.client.id } });
    expect(c.visits).toBe(1);
  });

  it("no toca citas de otro negocio", async () => {
    const a = await setup();
    const b = await setup();
    const other = await mk(b, new Date(now.getTime() - 2 * grace), "confirmed");
    await closePastBookings(tenantDb(a.t.id), a.t, now);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: other.id } })).status).toBe("confirmed");
  });
});
