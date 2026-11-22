import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "eng-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
  // SIN Schedule -> availableSlots siempre devuelve [] -> "sin huecos" garantizado.
  return { t, barber, service };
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

describe("Bot: poblar la lista de espera cuando no hay huecos", () => {
  it("cliente EXISTENTE -> encola directamente (sin pedir nombre)", async () => {
    const { t, service } = await setup();
    const phone = "+34600100001";
    await prisma.client.create({ data: { tenantId: t.id, name: "Rosa", phone } });

    await handleIncomingMessage(t.id, phone, "quiero una cita");
    await handleIncomingMessage(t.id, phone, "1"); // elige el único servicio
    const r3 = await handleIncomingMessage(t.id, phone, "0"); // me da igual el barbero

    expect(r3.replies.join(" ")).toMatch(/lista de espera/i);
    const rows = await prisma.waitlist.findMany({ where: { tenantId: t.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("waiting");
    expect(rows[0].serviceId).toBe(service.id);
    const conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id, phone } });
    expect(conv?.state).toBe("IDLE"); // no se queda colgado en ningún estado intermedio
  });

  it("cliente NUEVO -> pide nombre, luego crea cliente + encola", async () => {
    const { t } = await setup();
    const phone = "+34600100002";

    await handleIncomingMessage(t.id, phone, "quiero una cita");
    await handleIncomingMessage(t.id, phone, "1");
    const r3 = await handleIncomingMessage(t.id, phone, "0");
    expect(r3.replies.join(" ")).toMatch(/nombre/i);
    let conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id, phone } });
    expect(conv?.state).toBe("BOOK_WAITLIST_NAME");

    const r4 = await handleIncomingMessage(t.id, phone, "Marta López");
    expect(r4.replies.join(" ")).toMatch(/lista de espera/i);
    const client = await prisma.client.findFirst({ where: { tenantId: t.id, phone } });
    expect(client?.name).toBe("Marta López");
    const rows = await prisma.waitlist.findMany({ where: { tenantId: t.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].clientId).toBe(client!.id);
    conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id, phone } });
    expect(conv?.state).toBe("IDLE");
  });
});

describe("Bot: aceptar oferta de lista de espera ('SÍ')", () => {
  it("acepta correctamente y crea la cita (candidato barberId null vía offeredBarberId)", async () => {
    const { t, barber, service } = await setup();
    const phone = "+34600100003";
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Nuria", phone } });
    const slot = new Date("2030-07-15T09:00:00.000Z");
    await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: client.id, serviceId: service.id, barberId: null, flexible: true, status: "offered", offeredAt: new Date(), offeredBookingSlot: slot, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });

    const res = await handleIncomingMessage(t.id, phone, "sí");
    expect(res.replies.length).toBeGreaterThan(0); // el simulador ve confirmación, no pantalla en blanco
    expect(res.replies.join(" ")).toMatch(/hecho/i);

    const booking = await prisma.booking.findFirst({ where: { tenantId: t.id, clientId: client.id } });
    expect(booking).not.toBeNull();
    expect(booking?.barberId).toBe(barber.id);
    expect(booking?.fromWaitlist).toBe(true);
  });

  it("oferta caducada/ocupada -> el bot AVISA (ya no se queda mudo)", async () => {
    const { t, barber, service } = await setup();
    const phone = "+34600100004";
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Iker", phone } });
    const slot = new Date("2030-07-15T09:00:00.000Z");
    const wl = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: client.id, serviceId: service.id, barberId: null, flexible: true, status: "offered", offeredAt: new Date(), offeredBookingSlot: slot, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });
    // alguien ocupó el hueco mientras tanto
    const other = await prisma.client.create({ data: { tenantId: t.id, name: "Otro", phone: "+34600100005" } });
    await prisma.booking.create({ data: { tenantId: t.id, clientId: other.id, barberId: barber.id, serviceId: service.id, startAt: slot, endAt: new Date(slot.getTime() + 30 * 60000), status: "confirmed" } });

    const res = await handleIncomingMessage(t.id, phone, "sí");
    expect(res.replies.length).toBeGreaterThan(0); // NO mudo
    expect(res.replies.join(" ")).toMatch(/ocupado|caducado/i);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("expired");
  });

  it("REGRESIÓN Gate D: oferta caducada/ocupada + el AVISO de fallback también falla al enviarse -> say() lo contiene y setState('IDLE') SÍ se ejecuta igual", async () => {
    const { t, barber, service } = await setup();
    // Credenciales "reales" para que sendViaMeta intente de verdad el fetch
    // al mandar el mensaje de fallback ("ese hueco ya se ha ocupado...").
    await prisma.tenant.update({ where: { id: t.id }, data: { waAccessToken: "fake-token", waPhoneNumberId: "123456" } });
    const phone = "+34600100007";
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Nora", phone } });
    const slot = new Date("2030-07-15T09:00:00.000Z");
    const wl = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: client.id, serviceId: service.id, barberId: null, flexible: true, status: "offered", offeredAt: new Date(), offeredBookingSlot: slot, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });
    const other = await prisma.client.create({ data: { tenantId: t.id, name: "Otro", phone: "+34600100008" } });
    await prisma.booking.create({ data: { tenantId: t.id, clientId: other.id, barberId: barber.id, serviceId: service.id, startAt: slot, endAt: new Date(slot.getTime() + 30 * 60000), status: "confirmed" } });

    // El envío del propio mensaje de fallback también falla (no solo la
    // notificación original de la oferta).
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { code: 131047 } }), { status: 400 })));

    const res = await handleIncomingMessage(t.id, phone, "sí");
    // handleIncomingMessage NO debe reventar (say() atrapa el fallo internamente).
    expect(res.replies.length).toBeGreaterThan(0);
    const updated = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(updated?.status).toBe("expired");
    // El punto crítico: si say() no atrapara su propio fallo, el setState()
    // de la línea siguiente (engine.ts) nunca se ejecutaría y la
    // conversación quedaría fuera de IDLE para siempre.
    const conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id, phone } });
    expect(conv?.state).toBe("IDLE");
  });

  it("un 'sí' a mitad de OTRA reserva (state=BOOK_SLOT) NO secuestra una oferta de waitlist pendiente", async () => {
    const { t, barber, service } = await setup();
    const phone = "+34600100006";
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Leo", phone } });

    // oferta de waitlist pendiente (de OTRO hueco, no relacionado con la reserva en curso)
    const offerSlot = new Date("2030-08-01T09:00:00.000Z");
    const wl = await prisma.waitlist.create({
      data: { tenantId: t.id, clientId: client.id, serviceId: service.id, barberId: null, flexible: true, status: "offered", offeredAt: new Date(), offeredBookingSlot: offerSlot, offeredBarberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31") },
    });

    // conversación a mitad de flujo de reserva, esperando que elija un hueco (BOOK_SLOT)
    const conv = await prisma.waConversation.create({
      data: {
        tenantId: t.id, phone, clientId: client.id, state: "BOOK_SLOT",
        context: JSON.stringify({ serviceId: service.id, durationMin: 30, priceCents: 1500, slots: [{ iso: "2030-08-02T09:00:00.000Z", label: "09:00", barberId: barber.id, barberName: barber.name }] }),
      },
    });

    const res = await handleIncomingMessage(t.id, phone, "sí");
    // NO debe haber aceptado la oferta de waitlist (seguía en flujo de reserva)
    const wlAfter = await prisma.waitlist.findUnique({ where: { id: wl.id } });
    expect(wlAfter?.status).toBe("offered"); // intacta, no consumida
    const booking = await prisma.booking.findFirst({ where: { tenantId: t.id, clientId: client.id, fromWaitlist: true } });
    expect(booking).toBeNull();
    // el flujo de reserva sigue su curso normal (handleSlotChoice: sin match -> pide número)
    expect(res.replies.join(" ")).toMatch(/número/i);
    const convAfter = await prisma.waConversation.findFirst({ where: { id: conv.id } });
    expect(convAfter?.state).toBe("BOOK_SLOT");
  });
});
