import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { runReminders, runCronOnce } from "@/lib/cron";
import * as waSendModule from "@/lib/wa/send";

async function setup(overrides: Partial<{ status: string; reminderHours: string }> = {}) {
  const t = await prisma.tenant.create({
    data: { slug: "cron-" + Math.random().toString(36).slice(2), name: "t", status: overrides.status ?? "active", reminderHours: overrides.reminderHours ?? "[24,2]" },
  });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente", phone: "+34600300001" } });
  return { t, barber, service, client };
}

async function mkBooking(tenantId: string, barberId: string, serviceId: string, clientId: string, startAt: Date, extra: Partial<{ reminded24: boolean; reminded2: boolean; status: string }> = {}) {
  return prisma.booking.create({
    data: {
      tenantId, barberId, serviceId, clientId, startAt, endAt: new Date(startAt.getTime() + 30 * 60000),
      status: extra.status ?? "confirmed", reminded24: extra.reminded24 ?? false, reminded2: extra.reminded2 ?? false,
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
  await prisma.auditLog.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("runReminders", () => {
  it("envía reminded24 para una cita que empieza dentro de las próximas 24h y marca el flag", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 23 * 3600000); // dentro de las próximas 24h
    const b = await mkBooking(t.id, barber.id, service.id, client.id, startAt);

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);

    expect(stats.sent).toBe(1);
    const updated = await prisma.booking.findUnique({ where: { id: b.id } });
    expect(updated?.reminded24).toBe(true);
    expect(updated?.reminded2).toBe(false);
  });

  it("no reenvía si el flag ya está a true (idempotente entre ejecuciones)", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 23 * 3600000);
    await mkBooking(t.id, barber.id, service.id, client.id, startAt, { reminded24: true });

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(0);
  });

  it("sigue considerando 'debida' una cita en cada tick mientras el flag siga en false (autocura tras una caída larga del cron, sin desbordar la ventana)", async () => {
    const { t, barber, service, client } = await setup();
    // El cron llevaba horas caído — no importa: cada tick solo mira "¿faltan
    // <=24h para esta cita, todavía sin recordar?", así que en cuanto vuelve
    // a correr la encuentra igual, sin ventanas artificialmente ensanchadas.
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 10 * 3600000); // dentro de 24h
    await mkBooking(t.id, barber.id, service.id, client.id, startAt);

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(1);
  });

  it("nunca recuerda una cita que ya empezó", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() - 3600000); // ya empezó hace 1h
    await mkBooking(t.id, barber.id, service.id, client.id, startAt);

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(0);
  });

  it("no recuerda todavía una cita que está a más de 24h/2h vista", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 48 * 3600000); // a 48h, fuera de ambas ventanas
    await mkBooking(t.id, barber.id, service.id, client.id, startAt);

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(0);
  });

  it("reminded24 y reminded2 son flags independientes: una cita a 23h solo cruza el umbral de 24h, otra a 1h cruza AMBOS a la vez (la ventana de 2h está siempre dentro de la de 24h)", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const client2 = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente2", phone: "+34600300009" } });
    const startAt24 = new Date(now.getTime() + 23 * 3600000); // dentro de 24h, fuera de 2h
    const startAt2 = new Date(now.getTime() + 1 * 3600000); // dentro de 24h Y de 2h a la vez
    const b24 = await mkBooking(t.id, barber.id, service.id, client.id, startAt24);
    const bBoth = await mkBooking(t.id, barber.id, service.id, client2.id, startAt2);

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(3); // b24: solo reminded24 (1) · bBoth: reminded24 + reminded2 (2)

    const r24 = await prisma.booking.findUnique({ where: { id: b24.id } });
    expect(r24?.reminded24).toBe(true);
    expect(r24?.reminded2).toBe(false);
    const rBoth = await prisma.booking.findUnique({ where: { id: bBoth.id } });
    expect(rBoth?.reminded24).toBe(true);
    expect(rBoth?.reminded2).toBe(true);
  });

  it("ignora citas canceladas", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 23 * 3600000);
    await mkBooking(t.id, barber.id, service.id, client.id, startAt, { status: "cancelled" });

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);
    expect(stats.sent).toBe(0);
  });

  it("CAS: dos ejecuciones concurrentes de runReminders sobre la misma cita solo envían UNA vez", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const startAt = new Date(now.getTime() + 23 * 3600000);
    await mkBooking(t.id, barber.id, service.id, client.id, startAt);

    const db = tenantDb(t.id);
    const [s1, s2] = await Promise.all([
      runReminders(db, t, now),
      runReminders(db, t, now),
    ]);

    const totalSent = s1.sent + s2.sent;
    expect(totalSent).toBe(1); // exactamente un envío entre las dos ejecuciones
  });

  it("REGRESIÓN: un fallo de sendWa a mitad de lote NO deja huérfanas las citas restantes ni las marca como recordadas sin haberlo estado", async () => {
    const { t, barber, service, client } = await setup();
    const now = new Date("2030-07-15T10:00:00.000Z");
    const c2 = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente2", phone: "+34600300002" } });
    const c3 = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente3", phone: "+34600300003" } });
    const b1 = await mkBooking(t.id, barber.id, service.id, client.id, new Date(now.getTime() + 23 * 3600000));
    const b2 = await mkBooking(t.id, barber.id, service.id, c2.id, new Date(now.getTime() + 22 * 3600000));
    const b3 = await mkBooking(t.id, barber.id, service.id, c3.id, new Date(now.getTime() + 21 * 3600000));

    // sendWa falla para la 2ª cita procesada (blip transitorio real: una
    // escritura de BD dentro de sendWa/getOrCreateConversation, no el
    // envío de red en sí — sin credenciales de Meta configuradas,
    // sendViaMeta ni siquiera llega a llamar fetch, así que forzar el fallo
    // vía fetch no reproduciría el bug real).
    let call = 0;
    const sendWaSpy = vi.spyOn(waSendModule, "sendWa").mockImplementation(async () => {
      call++;
      if (call === 2) throw new Error("blip transitorio de BD");
      return {} as any;
    });

    const db = tenantDb(t.id);
    const stats = await runReminders(db, t, now);

    // B1 y B3 se enviaron (2 de 3); B2 falló pero NO debe quedar
    // marcada como recordada sin haberlo estado.
    expect(stats.sent).toBe(2);
    const rows = await prisma.booking.findMany({ where: { id: { in: [b1.id, b2.id, b3.id] } } });
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId[b2.id].reminded24).toBe(false); // revertido, no "enviado" falsamente
    expect(byId[b1.id].reminded24 || byId[b3.id].reminded24).toBe(true); // el resto del lote no se abortó

    // Y en el SIGUIENTE tick (sendWa ya sano), B2 se reintenta con éxito —
    // autocuración real, no pérdida permanente.
    sendWaSpy.mockImplementation(async () => ({}) as any);
    const retry = await runReminders(db, t, new Date(now.getTime() + 60000));
    expect(retry.sent).toBe(1);
    const b2After = await prisma.booking.findUnique({ where: { id: b2.id } });
    expect(b2After?.reminded24).toBe(true);
  });
});

describe("runCronOnce", () => {
  it("procesa tenants active/trial, ignora paused/churned, y registra un AuditLog cron.run", async () => {
    const now = new Date("2030-07-15T10:00:00.000Z");
    const active = await setup({ status: "active" });
    const paused = await setup({ status: "paused" });
    const churned = await setup({ status: "churned" });

    const startAt = new Date(now.getTime() + 23 * 3600000);
    await mkBooking(active.t.id, active.barber.id, active.service.id, active.client.id, startAt);
    await mkBooking(paused.t.id, paused.barber.id, paused.service.id, paused.client.id, startAt);
    await mkBooking(churned.t.id, churned.barber.id, churned.service.id, churned.client.id, startAt);

    const summary = await runCronOnce(now);

    expect(summary.tenantsProcessed).toBe(1); // solo el tenant activo
    expect(summary.remindersSent).toBe(1); // solo su cita, no las de paused/churned

    const audit = await prisma.auditLog.findFirst({ where: { action: "cron.run" } });
    expect(audit).toBeTruthy();
    expect(audit?.tenantId).toBeNull();
  });

  it("agrega offersExpired/offersReoffered de VARIOS tenants, no solo del último", async () => {
    // expireStaleOffers usa Date.now() real internamente (no acepta un `now`
    // inyectado), así que las fechas de la oferta deben ser relativas al
    // reloj real — igual que test/waitlist-concurrency.test.ts — aunque el
    // resto del test (reminders) sí usa el `now` fijo pasado a runCronOnce.
    const now = new Date("2030-07-15T10:00:00.000Z");
    const t1 = await setup();
    const t2 = await setup();
    const SLOT = new Date(Date.now() + 3 * 3600000);

    for (const { t, barber, service } of [t1, t2]) {
      await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
      const first = await prisma.client.create({ data: { tenantId: t.id, name: "Primero", phone: "+34600400001" } });
      await prisma.waitlist.create({
        data: { tenantId: t.id, clientId: first.id, serviceId: service.id, flexible: true, status: "offered", offeredAt: new Date(Date.now() - 20 * 60000), offeredBookingSlot: SLOT, offeredBarberId: barber.id, desiredFrom: new Date("2020-01-01"), desiredTo: new Date("2040-12-31") },
      });
      const second = await prisma.client.create({ data: { tenantId: t.id, name: "Segundo", phone: "+34600400002" } });
      await prisma.waitlist.create({ data: { tenantId: t.id, clientId: second.id, serviceId: service.id, flexible: true, desiredFrom: new Date("2020-01-01"), desiredTo: new Date("2040-12-31"), status: "waiting" } });
    }

    const summary = await runCronOnce(now);
    expect(summary.tenantsProcessed).toBe(2);
    expect(summary.offersExpired).toBe(2); // una por tenant, no solo la del último
    expect(summary.offersReoffered).toBe(2);
  });

  it("un fallo de envío en un tenant no impide que otro tenant reciba su recordatorio, y queda logueado (no silenciado)", async () => {
    const now = new Date("2030-07-15T10:00:00.000Z");
    const bad = await setup();
    const good = await setup();
    await mkBooking(bad.t.id, bad.barber.id, bad.service.id, bad.client.id, new Date(now.getTime() + 23 * 3600000));
    await mkBooking(good.t.id, good.barber.id, good.service.id, good.client.id, new Date(now.getTime() + 22 * 3600000));

    // El tenant "bad" se procesa primero (orden de creación) y su único envío falla.
    let call = 0;
    vi.spyOn(waSendModule, "sendWa").mockImplementation(async () => {
      call++;
      if (call === 1) throw new Error("fallo del tenant malo");
      return {} as any;
    });
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const summary = await runCronOnce(now);

    expect(summary.tenantsProcessed).toBe(2);
    expect(summary.remindersSent).toBe(1); // el tenant sano SÍ cuenta, el malo no
    expect(errSpy).toHaveBeenCalled(); // el fallo queda logueado, no tragado en silencio

    errSpy.mockRestore();
  });
});
