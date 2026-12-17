import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { detectOptOut } from "@/lib/bot/nlu";
import { runReminders } from "@/lib/cron";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "aviso-" + Math.random().toString(36).slice(2), name: "Barbería Test", reminderHours: "[24]" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
  return { t, barber, service };
}

beforeEach(async () => {
  process.env.BOT_AI_NOTICE = "on";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => {
  process.env.BOT_AI_NOTICE = "off";
  vi.unstubAllGlobals();
});

describe("Aviso de IA en el primer mensaje", () => {
  it("la primera respuesta va precedida del aviso: IA, negocio, privacidad, PERSONA y BAJA", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600400001", "hola");
    expect(r.replies.length).toBeGreaterThanOrEqual(2);
    const aviso = r.replies[0];
    expect(aviso).toMatch(/inteligencia artificial/i);
    expect(aviso).toContain("Barbería Test");
    expect(aviso).toContain("recepzia.com/privacidad");
    expect(aviso).toContain("PERSONA");
    expect(aviso).toContain("BAJA");
    expect(r.replies[1]).toMatch(/Soy \*?Ruby/i); // después, el saludo normal
  });

  it("solo una vez por conversación", async () => {
    const { t } = await setup();
    await handleIncomingMessage(t.id, "+34600400002", "hola");
    const r2 = await handleIncomingMessage(t.id, "+34600400002", "hola otra vez");
    expect(r2.replies.join(" ")).not.toMatch(/inteligencia artificial/i);
    const conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id, phone: "+34600400002" } });
    expect(conv?.aiNoticeAt).toBeInstanceOf(Date);
  });

  it("también delante del mensaje de cerrado", async () => {
    const { t } = await setup();
    // Horario de bot cerrado todos los días.
    await prisma.tenant.update({ where: { id: t.id }, data: { botSchedule: JSON.stringify({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }) } });
    const r = await handleIncomingMessage(t.id, "+34600400003", "hola");
    if (r.replies.length > 0) expect(r.replies[0]).toMatch(/inteligencia artificial/i);
  });
});

describe("BAJA / ALTA de recordatorios", () => {
  it("detectOptOut reconoce las formas habituales y no confunde reservas", () => {
    expect(detectOptOut("BAJA")).toBe("out");
    expect(detectOptOut("Baja.")).toBe("out");
    expect(detectOptOut("stop")).toBe("out");
    expect(detectOptOut("no quiero más recordatorios")).toBe("out");
    expect(detectOptOut("quiero darme de baja")).toBe("out");
    expect(detectOptOut("ALTA")).toBe("in");
    expect(detectOptOut("quiero cita el viernes")).toBeNull();
    expect(detectOptOut("me he dado un golpe y estoy de baja, puedo cambiar la cita?")).toBeNull();
  });

  it("BAJA marca al cliente, confirma y deja de mandarle recordatorios; ALTA lo revierte", async () => {
    const { t, barber, service } = await setup();
    const phone = "+34600400004";
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente", phone } });

    const r = await handleIncomingMessage(t.id, phone, "BAJA");
    expect(r.replies.join(" ")).toMatch(/No te enviaremos más recordatorios/);
    const c1 = await prisma.client.findUnique({ where: { id: client.id } });
    expect(c1?.waOptOutAt).toBeInstanceOf(Date);

    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 23 * 3600000);
    await prisma.booking.create({ data: { tenantId: t.id, barberId: barber.id, serviceId: service.id, clientId: client.id, startAt, endAt: new Date(startAt.getTime() + 30 * 60000), status: "confirmed" } });
    const db = tenantDb(t.id);
    expect((await runReminders(db, t, now)).sent).toBe(0);

    await handleIncomingMessage(t.id, phone, "ALTA");
    const c2 = await prisma.client.findUnique({ where: { id: client.id } });
    expect(c2?.waOptOutAt).toBeNull();
    expect((await runReminders(db, t, now)).sent).toBe(1);
  });
});
