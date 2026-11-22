import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { createBookingSafe, rescheduleSafe, isSlotFree } from "@/lib/booking/create";
import { addToWaitlist } from "@/lib/waitlist";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "bs-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "B" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Ana", phone: "+34600000001" } });
  return { t, barber, service, client, db: tenantDb(t.id) };
}

function baseInput(t: string, clientId: string, barberId: string, serviceId: string, startAt: Date) {
  return { tenantId: t, clientId, barberId, serviceId, startAt, durationMin: 30, priceCents: 1500, source: "dashboard" };
}

beforeEach(async () => {
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});

const T10 = new Date("2030-07-15T10:00:00.000Z");
const T1015 = new Date("2030-07-15T10:15:00.000Z");
const T1030 = new Date("2030-07-15T10:30:00.000Z");

describe("createBookingSafe: atómico frente a doble reserva", () => {
  it("crea el hueco libre (happy path)", async () => {
    const { t, barber, service, client, db } = await setup();
    const res = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.booking.startAt.toISOString()).toBe(T10.toISOString());
    expect(await prisma.booking.count()).toBe(1);
  });

  it("rechaza un segundo booking que solapa (mismo barbero, misma hora)", async () => {
    const { t, barber, service, client, db } = await setup();
    const a = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    expect(a.ok).toBe(true);
    // solapa (10:15 dentro de 10:00-10:30)
    const b = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T1015));
    expect(b.ok).toBe(false);
    if (!b.ok) expect(b.reason).toBe("slot-taken");
    expect(await prisma.booking.count()).toBe(1); // no se creó el segundo
  });

  it("permite citas consecutivas (fin de una == inicio de la siguiente)", async () => {
    const { t, barber, service, client, db } = await setup();
    await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10)); // 10:00-10:30
    const b = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T1030)); // 10:30-11:00
    expect(b.ok).toBe(true);
    expect(await prisma.booking.count()).toBe(2);
  });

  it("un booking cancelado NO ocupa (libera el hueco)", async () => {
    const { t, barber, service, client, db } = await setup();
    const a = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    if (a.ok) await prisma.booking.update({ where: { id: a.booking.id }, data: { status: "cancelled" } });
    const b = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    expect(b.ok).toBe(true);
  });

  it.each(["client", "barber", "service"] as const)(
    "rechaza una relación %s de otro tenant",
    async (relation) => {
      const { t, barber, service, client, db } = await setup();
      const foreignTenant = await prisma.tenant.create({
        data: {
          slug: "foreign-" + Math.random().toString(36).slice(2),
          name: "Otro tenant",
        },
      });
      const foreign = {
        client: await prisma.client.create({
          data: {
            tenantId: foreignTenant.id,
            name: "Cliente ajeno",
            phone: "+34699999999",
          },
        }),
        barber: await prisma.barber.create({
          data: { tenantId: foreignTenant.id, name: "Barbero ajeno" },
        }),
        service: await prisma.service.create({
          data: { tenantId: foreignTenant.id, name: "Servicio ajeno" },
        }),
      };
      const ids = {
        clientId: relation === "client" ? foreign.client.id : client.id,
        barberId: relation === "barber" ? foreign.barber.id : barber.id,
        serviceId: relation === "service" ? foreign.service.id : service.id,
      };

      const res = await createBookingSafe(
        db,
        baseInput(t.id, ids.clientId, ids.barberId, ids.serviceId, T10)
      );

      expect(res).toEqual({ ok: false, reason: "invalid-relation" });
      expect(await prisma.booking.count()).toBe(0);
    }
  );
});

describe("rescheduleSafe: mover cita sin doble reserva", () => {
  it("mueve a un hueco libre", async () => {
    const { t, barber, service, client, db } = await setup();
    const a = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    if (!a.ok) throw new Error("setup");
    const r = await rescheduleSafe(db, { bookingId: a.booking.id, barberId: barber.id, newStart: T1030, durationMin: 30 });
    expect(r.ok).toBe(true);
    const moved = await prisma.booking.findUnique({ where: { id: a.booking.id } });
    expect(moved?.startAt.toISOString()).toBe(T1030.toISOString());
  });

  it("rechaza mover encima de OTRA cita (no de sí misma)", async () => {
    const { t, barber, service, client, db } = await setup();
    const a = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10)); // ocupa 10:00
    const b = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T1030)); // ocupa 10:30
    if (!a.ok || !b.ok) throw new Error("setup");
    // intentar mover b encima de a
    const r = await rescheduleSafe(db, { bookingId: b.booking.id, barberId: barber.id, newStart: T10, durationMin: 30 });
    expect(r.ok).toBe(false);
  });

  it("permite 'mover' a su propia hora (no colisiona consigo misma)", async () => {
    const { t, barber, service, client, db } = await setup();
    const a = await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    if (!a.ok) throw new Error("setup");
    const r = await rescheduleSafe(db, { bookingId: a.booking.id, barberId: barber.id, newStart: T10, durationMin: 30 });
    expect(r.ok).toBe(true);
  });

  it("rechaza mover una cita a un barbero de otro tenant", async () => {
    const { t, barber, service, client, db } = await setup();
    const booking = await createBookingSafe(
      db,
      baseInput(t.id, client.id, barber.id, service.id, T10)
    );
    if (!booking.ok) throw new Error("setup");
    const foreignTenant = await prisma.tenant.create({
      data: {
        slug: "foreign-" + Math.random().toString(36).slice(2),
        name: "Otro tenant",
      },
    });
    const foreignBarber = await prisma.barber.create({
      data: { tenantId: foreignTenant.id, name: "Barbero ajeno" },
    });

    const result = await rescheduleSafe(db, {
      bookingId: booking.booking.id,
      barberId: foreignBarber.id,
      newStart: T1030,
      durationMin: 30,
    });

    expect(result).toEqual({ ok: false, reason: "invalid-relation" });
    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.booking.id },
    });
    expect(stored.barberId).toBe(barber.id);
    expect(stored.startAt.toISOString()).toBe(T10.toISOString());
  });
});

describe("isSlotFree", () => {
  it("true si libre, false si ocupado", async () => {
    const { t, barber, service, client, db } = await setup();
    expect(await isSlotFree(db, barber.id, T10, 30)).toBe(true);
    await createBookingSafe(db, baseInput(t.id, client.id, barber.id, service.id, T10));
    expect(await isSlotFree(db, barber.id, T10, 30)).toBe(false);
  });
});

describe("addToWaitlist: integridad de relaciones tenant", () => {
  it.each(["client", "barber", "service"] as const)(
    "rechaza una relación %s de otro tenant",
    async (relation) => {
      const { t, barber, service, client, db } = await setup();
      const foreignTenant = await prisma.tenant.create({
        data: {
          slug: "foreign-wl-" + Math.random().toString(36).slice(2),
          name: "Otro tenant",
        },
      });
      const foreign = {
        client: await prisma.client.create({
          data: {
            tenantId: foreignTenant.id,
            name: "Cliente ajeno",
            phone: "+34688888888",
          },
        }),
        barber: await prisma.barber.create({
          data: { tenantId: foreignTenant.id, name: "Barbero ajeno" },
        }),
        service: await prisma.service.create({
          data: { tenantId: foreignTenant.id, name: "Servicio ajeno" },
        }),
      };

      const result = await addToWaitlist(db, t.id, {
        clientId: relation === "client" ? foreign.client.id : client.id,
        barberId: relation === "barber" ? foreign.barber.id : barber.id,
        serviceId: relation === "service" ? foreign.service.id : service.id,
      });

      expect(result).toMatchObject({ ok: false });
      expect(await prisma.waitlist.count()).toBe(0);
    }
  );
});
