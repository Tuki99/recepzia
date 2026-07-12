import { describe, it, expect, beforeEach } from "vitest";
import { TZDate } from "@date-fns/tz";
import { prisma } from "@/lib/db";
import { availableSlots } from "@/lib/booking/slots";

async function setup(tz: string, day: Date) {
  const t = await prisma.tenant.create({ data: { slug: "tz-" + Math.random().toString(36).slice(2), name: "t", timezone: tz } });
  const b = await prisma.barber.create({ data: { tenantId: t.id, name: "B" } });
  const weekday = new TZDate(day.getTime(), tz).getDay(); // día de la semana EN la zona del tenant
  await prisma.schedule.create({ data: { tenantId: t.id, barberId: b.id, weekday, startMin: 540, endMin: 1200 } }); // 9:00–20:00
  return { t, b };
}

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.scheduleException.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});

// Fechas en 2030 (siempre futuras respecto a "ahora") + nowOverride, para que el
// corte "ya pasó" sea determinista y no dependa de la fecha real de ejecución.
const SUMMER = new Date(Date.UTC(2030, 6, 15, 12, 0)); // 15-jul-2030
const WINTER = new Date(Date.UTC(2030, 0, 15, 12, 0)); // 15-ene-2030
const SUMMER_PAST = new Date(Date.UTC(2030, 6, 14));
const WINTER_PAST = new Date(Date.UTC(2030, 0, 14));

describe("availableSlots: correcto por tenant.timezone, independiente de la TZ del proceso", () => {
  it("Madrid en verano (DST +02:00): 09:00 => 07:00Z", async () => {
    const { t, b } = await setup("Europe/Madrid", SUMMER);
    const slots = await availableSlots(t.id, b.id, 30, SUMMER, 15, SUMMER_PAST);
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].label).toBe("09:00");
    expect(slots[0].start.toISOString()).toBe("2030-07-15T07:00:00.000Z");
  });

  it("Canarias en verano (+01:00): 09:00 => 08:00Z (distinto de Madrid => honra tenant.timezone)", async () => {
    const { t, b } = await setup("Atlantic/Canary", SUMMER);
    const slots = await availableSlots(t.id, b.id, 30, SUMMER, 15, SUMMER_PAST);
    expect(slots[0].start.toISOString()).toBe("2030-07-15T08:00:00.000Z");
  });

  it("Madrid en invierno (DST +01:00): 09:00 => 08:00Z", async () => {
    const { t, b } = await setup("Europe/Madrid", WINTER);
    const slots = await availableSlots(t.id, b.id, 30, WINTER, 15, WINTER_PAST);
    expect(slots[0].start.toISOString()).toBe("2030-01-15T08:00:00.000Z");
  });

  it("una reserva ocupa su hueco (solape por instantes absolutos)", async () => {
    const { t, b } = await setup("Europe/Madrid", SUMMER);
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "c", phone: "+34600000000" } });
    const svc = await prisma.service.create({ data: { tenantId: t.id, name: "s" } });
    await prisma.booking.create({
      data: { tenantId: t.id, clientId: client.id, barberId: b.id, serviceId: svc.id, startAt: new Date("2030-07-15T07:00:00.000Z"), endAt: new Date("2030-07-15T07:30:00.000Z"), status: "confirmed" },
    });
    const slots = await availableSlots(t.id, b.id, 30, SUMMER, 15, SUMMER_PAST);
    expect(slots.find((s) => s.label === "09:00")).toBeUndefined();
    expect(slots.find((s) => s.label === "09:30")).toBeDefined();
  });

  it("corte 'ya pasó': con now a las 12:00 Madrid, no ofrece huecos de la mañana", async () => {
    const { t, b } = await setup("Europe/Madrid", SUMMER);
    const now = new Date("2030-07-15T10:00:00.000Z"); // 12:00 Madrid
    const slots = await availableSlots(t.id, b.id, 30, SUMMER, 15, now);
    expect(slots.every((s) => s.start.getTime() > now.getTime())).toBe(true);
    expect(slots.find((s) => s.label === "09:00")).toBeUndefined();
  });
});
