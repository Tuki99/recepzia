import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { detectIntentRules } from "@/lib/bot/nlu";
import { cleanClientName, handleIncomingMessage } from "@/lib/bot/engine";
import { failUndeliveredOffer } from "@/lib/waitlist";

// ── Fix 2: un número embebido en una frase ya no elige opción ────────────────

describe("optionHint: solo cuando el mensaje ES una elección", () => {
  const CHOOSES: [string, number][] = [["1", 1], ["el 2", 2], ["opción 3", 3], ["opcion 3", 3], ["quiero el 2", 2], ["2.", 2], ["el 2 por favor", 2]];
  const NOT_CHOOSES = ["a las 2", "puedo el martes que viene a las 2", "el martes a las 17:00", "sobre las 5 mejor", "tengo 2 niños"];
  for (const [p, n] of CHOOSES) it(`${JSON.stringify(p)} elige la opción ${n}`, () => expect(detectIntentRules(p).optionHint).toBe(n));
  for (const p of NOT_CHOOSES) it(`${JSON.stringify(p)} NO elige opción`, () => expect(detectIntentRules(p).optionHint).toBeUndefined());
});

// ── Fix 3: el nombre no traga la frase entera ────────────────────────────────

describe("cleanClientName", () => {
  it("caso real: 'A nombre de Alberto, el martes a las 17:00' → 'Alberto'", () =>
    expect(cleanClientName("A nombre de Alberto, el martes a las 17:00")).toBe("Alberto"));
  it("'me llamo Juan Pérez' → 'Juan Pérez'", () => expect(cleanClientName("me llamo Juan Pérez")).toBe("Juan Pérez"));
  it("'Marta' → 'Marta'", () => expect(cleanClientName("Marta")).toBe("Marta"));
  it("'José Luis García' → intacto", () => expect(cleanClientName("José Luis García")).toBe("José Luis García"));
  it("con dígitos → null (repreguntar)", () => expect(cleanClientName("el martes a las 17:00")).toBeNull());
  it("frase larga sin nombre → null", () => expect(cleanClientName("pues no se dime tu cual me recomiendas mejor hoy")).toBeNull());
});

// ── Fix 1: oferta no entregada (131047) → expirar y pasar al siguiente ──────

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "rw-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana Barber" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  return { t, barber, corte };
}
const SLOT = new Date("2030-07-15T09:00:00.000Z");

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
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

describe("failUndeliveredOffer", () => {
  it("expira la oferta fantasma y reoferta el hueco al siguiente candidato", async () => {
    const { t, barber, corte } = await setup();
    const c1 = await prisma.client.create({ data: { tenantId: t.id, name: "Frio", phone: "+34600800001" } });
    const c2 = await prisma.client.create({ data: { tenantId: t.id, name: "Caliente", phone: "+34600800002" } });
    // c2 tiene ventana abierta (escribió hace nada)
    const conv = await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600800002", state: "IDLE", context: "{}" } });
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola" } });
    // c1 tiene la oferta fantasma; c2 espera
    const wl1 = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c1.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "offered", offeredAt: new Date(), offeredBarberId: barber.id, offeredBookingSlot: SLOT } });
    const wl2 = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c2.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });

    const acted = await failUndeliveredOffer(t.id, "34600800001"); // recipient_id sin '+', como lo manda Meta
    expect(acted).toBe(true);

    expect((await prisma.waitlist.findUnique({ where: { id: wl1.id } }))?.status).toBe("expired");
    const next = await prisma.waitlist.findUnique({ where: { id: wl2.id } });
    expect(next?.status).toBe("offered");
    expect(next?.offeredBookingSlot?.toISOString()).toBe(SLOT.toISOString());
  });

  it("es idempotente: una redelivery del mismo status no hace nada", async () => {
    const { t, barber, corte } = await setup();
    const c1 = await prisma.client.create({ data: { tenantId: t.id, name: "Frio", phone: "+34600800003" } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c1.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "offered", offeredAt: new Date(), offeredBarberId: barber.id, offeredBookingSlot: SLOT } });
    expect(await failUndeliveredOffer(t.id, "34600800003")).toBe(true);
    expect(await failUndeliveredOffer(t.id, "34600800003")).toBe(false);
  });

  it("sin oferta pendiente no hace nada", async () => {
    const { t } = await setup();
    expect(await failUndeliveredOffer(t.id, "34600800009")).toBe(false);
  });
});

describe("offerGap prioriza clientes con ventana de 24h abierta", () => {
  it("con dos candidatos iguales, gana el que puede RECIBIR la oferta", async () => {
    const { t, barber, corte } = await setup();
    // c1 (frío, apuntado antes) vs c2 (ventana abierta, apuntado después)
    const c1 = await prisma.client.create({ data: { tenantId: t.id, name: "Frio", phone: "+34600800011" } });
    const c2 = await prisma.client.create({ data: { tenantId: t.id, name: "Caliente", phone: "+34600800012" } });
    const conv = await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600800012", state: "IDLE", context: "{}" } });
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola" } });
    const wl1 = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c1.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting", createdAt: new Date("2030-01-01") } });
    const wl2 = await prisma.waitlist.create({ data: { tenantId: t.id, clientId: c2.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting", createdAt: new Date("2030-06-01") } });

    // dispara una oferta cancelando una cita que libera el hueco
    const owner = await prisma.client.create({ data: { tenantId: t.id, name: "Dueño", phone: "+34600800013" } });
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barber.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 30 * 60000), status: "cancelled" } });
    const { recoverGapForBooking } = await import("@/lib/waitlist");
    await recoverGapForBooking(t.id, cancelled.id);

    expect((await prisma.waitlist.findUnique({ where: { id: wl2.id } }))?.status).toBe("offered");
    expect((await prisma.waitlist.findUnique({ where: { id: wl1.id } }))?.status).toBe("waiting");
  });
});
