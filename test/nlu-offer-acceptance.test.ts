import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { isOfferAcceptance, detectIntentRules } from "@/lib/bot/nlu";
import { handleIncomingMessage } from "@/lib/bot/engine";

// ── Unidad: matcher generoso de aceptación de oferta ─────────────────────────

describe("isOfferAcceptance: respuestas naturales a '¿quieres este hueco?'", () => {
  const YES = [
    "si", "sí", "Sí", "vale", "ok", "claro", "genial",
    "sí!", "vale!", "perfecto!",            // puntuación
    "si claro", "sí, claro", "si porfa", "sí por favor", "ok gracias", "venga va",
    "sí quiero", "si quiero",               // antes caían en `book`
    "quiero ese hueco", "quiero esa hora",  // antes caían en `book`
    "me lo quedo", "de acuerdo", "por supuesto", "sip",
  ];
  const NO = [
    "no", "ahora no", "mejor no", "paso", "no puedo", "no quiero",
    "si no puedo ir",                       // condicional con negación
    "quiero cita", "quiero cortarme el pelo", // reserva NUEVA, no la oferta
    "cancelar", "hola", "3", "",
  ];
  for (const p of YES) it(`acepta ${JSON.stringify(p)}`, () => expect(isOfferAcceptance(p)).toBe(true));
  for (const p of NO) it(`rechaza ${JSON.stringify(p)}`, () => expect(isOfferAcceptance(p)).toBe(false));
});

describe("detectIntentRules: la puntuación ya no rompe el match exacto", () => {
  it('"vale!" es affirm por reglas (sin LLM)', () => expect(detectIntentRules("vale!").intent).toBe("affirm"));
  it('"sí!" es affirm por reglas (sin LLM)', () => expect(detectIntentRules("sí!").intent).toBe("affirm"));
  it('"no." es negate por reglas', () => expect(detectIntentRules("no.").intent).toBe("negate"));
});

// ── Integración: el engine acepta la oferta con la frase natural ─────────────

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "oa-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana Barber" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  return { t, barber, corte };
}

const SLOT = new Date("2030-07-15T09:00:00.000Z");

async function mkOffer(t: { id: string }, barberId: string, serviceId: string, phone: string) {
  const waiter = await prisma.client.create({ data: { tenantId: t.id, name: "Waiter", phone } });
  return prisma.waitlist.create({
    data: {
      tenantId: t.id, clientId: waiter.id, serviceId, barberId,
      desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"),
      status: "offered", offeredAt: new Date(), offeredBarberId: barberId, offeredBookingSlot: SLOT,
    },
  });
}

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

describe("engine + oferta pendiente", () => {
  it('"sí quiero" acepta la oferta (antes arrancaba una reserva nueva)', async () => {
    const { t, barber, corte } = await setup();
    const wl = await mkOffer(t, barber.id, corte.id, "+34600700001");

    const { replies } = await handleIncomingMessage(t.id, "+34600700001", "sí quiero");

    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("filled");
    const booking = await prisma.booking.findFirst({ where: { tenantId: t.id, status: "confirmed" } });
    expect(booking?.startAt.toISOString()).toBe(SLOT.toISOString());
    expect(replies.join(" ")).toContain("Hecho");
  });

  it('"quiero ese hueco" acepta la oferta', async () => {
    const { t, barber, corte } = await setup();
    const wl = await mkOffer(t, barber.id, corte.id, "+34600700002");
    await handleIncomingMessage(t.id, "+34600700002", "quiero ese hueco");
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("filled");
  });

  it('"quiero cita" con oferta pendiente NO la acepta (es una reserva nueva)', async () => {
    const { t, barber, corte } = await setup();
    const wl = await mkOffer(t, barber.id, corte.id, "+34600700003");
    await handleIncomingMessage(t.id, "+34600700003", "quiero cita");
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("offered"); // la oferta sigue viva
    expect(await prisma.booking.count({ where: { tenantId: t.id } })).toBe(0);
  });

  it('sin oferta pendiente, "sí quiero" sigue su flujo normal (no revienta)', async () => {
    const { t } = await setup();
    await prisma.client.create({ data: { tenantId: t.id, name: "C", phone: "+34600700004" } });
    const { replies } = await handleIncomingMessage(t.id, "+34600700004", "sí quiero");
    expect(replies.length).toBeGreaterThan(0); // responde algo (arranca reserva), no silencio
  });
});
