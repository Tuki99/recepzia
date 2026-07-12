import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { recoverGapForBooking, acceptWaitlistOffer, expireStaleOffers } from "@/lib/waitlist";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "wl-" + Math.random().toString(36).slice(2), name: "t" } });
  const barberA = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana Barber" } });
  const barberB = await prisma.barber.create({ data: { tenantId: t.id, name: "Bea Barber" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const combo = await prisma.service.create({ data: { tenantId: t.id, name: "Corte + Barba", durationMin: 60, priceCents: 2500 } });
  // barberA hace corte y combo; barberB solo corte
  await prisma.barberService.create({ data: { barberId: barberA.id, serviceId: corte.id } });
  await prisma.barberService.create({ data: { barberId: barberA.id, serviceId: combo.id } });
  await prisma.barberService.create({ data: { barberId: barberB.id, serviceId: corte.id } });
  return { t, barberA, barberB, corte, combo };
}

async function mkClient(tenantId: string, phone: string, name = "Cliente") {
  return prisma.client.create({ data: { tenantId, name, phone } });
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

const SLOT = new Date("2030-07-15T09:00:00.000Z"); // hueco liberado por la cancelación

describe("recoverGapForBooking: oferta al mejor candidato elegible", () => {
  it("sin candidatos en la cola -> null", async () => {
    const { t, barberA, corte } = await setup();
    const client = await mkClient(t.id, "+34600000001");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: client.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    expect(await recoverGapForBooking(t.id, cancelled.id)).toBeNull();
  });

  it("oferta al candidato con afinidad de barbero y marca offeredBarberId", async () => {
    const { t, barberA, corte } = await setup();
    const owner = await mkClient(t.id, "+34600000002");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000003");
    const wl = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, barberId: barberA.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    const res = await recoverGapForBooking(t.id, cancelled.id);
    expect(res).not.toBeNull();
    expect(res?.affinity).toBe(true);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("offered");
    expect(updated?.offeredBarberId).toBe(barberA.id);
    expect(updated?.offeredBookingSlot?.toISOString()).toBe(SLOT.toISOString());
  });

  it("NO oferta a un candidato cuyo barbero preferido no ofrece ese servicio (barbero equivocado)", async () => {
    const { t, barberB, corte } = await setup();
    // el hueco se libera en barberB; barberB SÍ ofrece corte -> candidato elegible
    const owner = await mkClient(t.id, "+34600000004");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberB.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000005");
    // candidato quiere "combo" (60min) que barberB NO ofrece -> debe ser excluido
    const combo = await prisma.service.findFirst({ where: { tenantId: t.id, name: "Corte + Barba" } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: combo!.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    const res = await recoverGapForBooking(t.id, cancelled.id);
    expect(res).toBeNull(); // ningún candidato elegible: barberB no hace combo
  });

  it("NO oferta si la duración del servicio del candidato no cabe (choca con la siguiente cita)", async () => {
    const { t, barberA, corte, combo } = await setup();
    const owner = await mkClient(t.id, "+34600000006");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    // otra cita de barberA empieza 30min después del hueco liberado -> el combo (60min) no cabe
    const other = await mkClient(t.id, "+34600000007");
    await prisma.booking.create({ data: { tenantId: t.id, clientId: other.id, barberId: barberA.id, serviceId: corte.id, startAt: new Date(SLOT.getTime() + 30 * 60000), endAt: new Date(SLOT.getTime() + 60 * 60000), status: "confirmed" } });
    const waiter = await mkClient(t.id, "+34600000008");
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: combo.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    expect(await recoverGapForBooking(t.id, cancelled.id)).toBeNull();
  });

  it("candidato flexible con barberId preferido DISTINTO recibe el hueco del barbero que se liberó, no el suyo", async () => {
    const { t, barberA, barberB, corte } = await setup();
    const owner = await mkClient(t.id, "+34600000009");
    // se libera un hueco de barberA
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000010");
    // el candidato PREFIERE barberB pero es flexible
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, barberId: barberB.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    const res = await recoverGapForBooking(t.id, cancelled.id);
    expect(res?.barberId).toBe(barberA.id); // el hueco es de A, no de B (su preferido)
  });
});

describe("acceptWaitlistOffer: crea la cita para el barbero EFECTIVO del hueco", () => {
  it("candidato con barberId null (offeredBarberId es la fuente de verdad) -> SÍ recibe cita", async () => {
    const { t, barberA, corte } = await setup();
    const owner = await mkClient(t.id, "+34600000011");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000012");
    const wl = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, barberId: null, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    await recoverGapForBooking(t.id, cancelled.id); // pasa a 'offered'
    const booking = await acceptWaitlistOffer(t.id, wl.id);
    expect(booking).not.toBeNull();
    expect(booking?.barberId).toBe(barberA.id);
    expect(booking?.fromWaitlist).toBe(true);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("filled");
  });

  it("precedencia correcta: barbero preferido distinto del hueco ofertado -> se reserva con el barbero del HUECO, no el preferido", async () => {
    const { t, barberA, barberB, corte } = await setup();
    const owner = await mkClient(t.id, "+34600000013");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000014");
    const wl = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, barberId: barberB.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    await recoverGapForBooking(t.id, cancelled.id);
    const booking = await acceptWaitlistOffer(t.id, wl.id);
    expect(booking?.barberId).toBe(barberA.id); // NO barberB (su preferido) — sería doble reserva del barbero equivocado
  });

  it("oferta caducada/inexistente -> null, sin crear cita", async () => {
    const { t } = await setup();
    expect(await acceptWaitlistOffer(t.id, "no-existe")).toBeNull();
  });

  it("el hueco ya no está libre al aceptar (revalidación atómica) -> null y la oferta pasa a expired", async () => {
    const { t, barberA, corte } = await setup();
    const owner = await mkClient(t.id, "+34600000015");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const waiter = await mkClient(t.id, "+34600000016");
    const wl = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });
    await recoverGapForBooking(t.id, cancelled.id);

    // alguien más ocupa el hueco (p.ej. por el panel) ANTES de que el candidato responda "SÍ"
    const other = await mkClient(t.id, "+34600000017");
    await prisma.booking.create({ data: { tenantId: t.id, clientId: other.id, barberId: barberA.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "confirmed" } });

    const booking = await acceptWaitlistOffer(t.id, wl.id);
    expect(booking).toBeNull();
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("expired");
  });
});

describe("expireStaleOffers: caducidad y re-oferta al siguiente candidato", () => {
  it("oferta cuyo hueco ya PASÓ -> expired, SIN reofertar", async () => {
    const { t, barberA, corte } = await setup();
    const waiter = await mkClient(t.id, "+34600000018");
    const wl = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, flexible: true, desiredFrom: new Date("2020-01-01"), desiredTo: new Date("2035-12-31"), status: "offered", offeredAt: new Date("2020-01-01"), offeredBookingSlot: new Date("2020-01-01T09:00:00Z"), offeredBarberId: barberA.id },
    });
    await expireStaleOffers(t.id);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("expired");
  });

  it("oferta caducada por tiempo (hueco aún futuro) -> reoferta al siguiente candidato de la cola", async () => {
    const { t, barberA, corte } = await setup();
    const first = await mkClient(t.id, "+34600000019");
    const stale = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: first.id, serviceId: corte.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "offered", offeredAt: new Date(Date.now() - 20 * 60000), offeredBookingSlot: SLOT, offeredBarberId: barberA.id },
    });
    const second = await mkClient(t.id, "+34600000020");
    const waiting = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: second.id, serviceId: corte.id, flexible: true, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" },
    });

    await expireStaleOffers(t.id, 15);

    const staleAfter = await prisma.waitlist.findUnique({ where: { id: stale.id } });
    expect(staleAfter?.status).toBe("expired");
    const waitingAfter = await prisma.waitlist.findUnique({ where: { id: waiting.id } });
    expect(waitingAfter?.status).toBe("offered"); // se reofertó al segundo
    expect(waitingAfter?.offeredBarberId).toBe(barberA.id);
  });
});
