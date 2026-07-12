import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { recoverGapForBooking, acceptWaitlistOffer, expireStaleOffers } from "@/lib/waitlist";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "conc-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
  return { t, barber, service };
}
async function mkClient(tenantId: string, phone: string) {
  return prisma.client.create({ data: { tenantId, name: "Cliente " + phone, phone } });
}

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

const SLOT = new Date("2030-07-15T09:00:00.000Z");

describe("Concurrencia: el mismo hueco NUNCA se oferta a dos clientes distintos", () => {
  it("dos invocaciones SIMULTÁNEAS de recoverGapForBooking para la misma cancelación -> solo UNA oferta viva", async () => {
    const { t, barber, service } = await setup();
    const owner = await mkClient(t.id, "+34600200001");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barber.id, serviceId: service.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const c1 = await mkClient(t.id, "+34600200002");
    const c2 = await mkClient(t.id, "+34600200003");
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c1.id, serviceId: service.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c2.id, serviceId: service.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    // Dos llamadas disparadas A LA VEZ, como haría una redelivery del webhook
    // o dos rutas de cancelación invocando la recuperación para el mismo booking.
    const [r1, r2] = await Promise.all([
      recoverGapForBooking(t.id, cancelled.id),
      recoverGapForBooking(t.id, cancelled.id),
    ]);

    const offeredRows = await prisma.waitlist.findMany({ where: { tenantId: t.id, status: "offered" } });
    expect(offeredRows).toHaveLength(1); // NUNCA dos ofertas para el mismo hueco
    // Exactamente una de las dos llamadas ganó (la otra vio "already offered" y devolvió null).
    const winners = [r1, r2].filter(Boolean);
    expect(winners).toHaveLength(1);
  });

  it("dos expireStaleOffers concurrentes sobre la misma oferta caducada -> solo UNA reoferta al siguiente", async () => {
    const { t, barber, service } = await setup();
    const first = await mkClient(t.id, "+34600200004");
    await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: first.id, serviceId: service.id, flexible: true, status: "offered", offeredAt: new Date(Date.now() - 20 * 60000), offeredBookingSlot: SLOT, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });
    const second = await mkClient(t.id, "+34600200005");
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: second.id, serviceId: service.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    await Promise.all([expireStaleOffers(t.id, 15), expireStaleOffers(t.id, 15)]);

    const offeredRows = await prisma.waitlist.findMany({ where: { tenantId: t.id, status: "offered" } });
    expect(offeredRows).toHaveLength(1); // el "second" quedó ofertado UNA sola vez, no reofertado dos veces
  });

  it("dos 'SÍ' simultáneos a la MISMA oferta -> solo UNA crea la cita, la otra no pisa el estado", async () => {
    const { t, barber, service } = await setup();
    const client = await mkClient(t.id, "+34600200006");
    const wl = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: client.id, serviceId: service.id, flexible: true, status: "offered", offeredAt: new Date(), offeredBookingSlot: SLOT, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });

    const [b1, b2] = await Promise.all([
      acceptWaitlistOffer(t.id, wl.id),
      acceptWaitlistOffer(t.id, wl.id),
    ]);

    const bookings = await prisma.booking.findMany({ where: { tenantId: t.id, fromWaitlist: true } });
    expect(bookings).toHaveLength(1); // UNA sola cita creada, no dos
    const winners = [b1, b2].filter(Boolean);
    expect(winners).toHaveLength(1);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("filled"); // nunca se queda colgada en 'accepting'
  });
});
