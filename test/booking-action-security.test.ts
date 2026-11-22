import { beforeEach, describe, expect, it, vi } from "vitest";

const getTenantContextStrict = vi.hoisted(() => vi.fn());
const availableSlots = vi.hoisted(() => vi.fn());
const createBookingSafe = vi.hoisted(() => vi.fn());
const settleWaitlistForBooking = vi.hoisted(() => vi.fn());
const logAudit = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/ctx", () => ({ getTenantContextStrict }));
vi.mock("@/lib/booking/slots", () => ({ availableSlots }));
vi.mock("@/lib/booking/create", () => ({ createBookingSafe }));
vi.mock("@/lib/waitlist", () => ({
  recoverGapForBooking: vi.fn(),
  settleWaitlistForBooking,
}));
vi.mock("@/lib/audit", () => ({ logAudit }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { createBooking } from "@/app/actions/bookings";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";

const START = "2030-07-15T10:00:00.000Z";
const KNOWN_PHONE = "+34698765432";

async function setupContext(role: "owner" | "barber") {
  const suffix = Math.random().toString(36).slice(2);
  const tenant = await prisma.tenant.create({
    data: {
      slug: `booking-action-${suffix}`,
      name: "Tenant prueba",
      barberCanCreateBookings: true,
      barberSeesAllCalendars: true,
      barberSeesClientPhones: false,
    },
  });
  const barber = await prisma.barber.create({
    data: { tenantId: tenant.id, name: "Profesional", active: true },
  });
  const service = await prisma.service.create({
    data: {
      tenantId: tenant.id,
      name: "Corte",
      active: true,
      durationMin: 30,
      priceCents: 2000,
    },
  });
  await prisma.barberService.create({
    data: { barberId: barber.id, serviceId: service.id },
  });

  getTenantContextStrict.mockResolvedValue({
    tenantId: tenant.id,
    tenant,
    db: tenantDb(tenant.id),
    session: {
      sub: `user-${suffix}`,
      email: `${role}-${suffix}@example.test`,
      role,
      tenantId: tenant.id,
      barberId: role === "barber" ? barber.id : null,
    },
  });
  availableSlots.mockResolvedValue([
    { start: new Date(START), label: "10:00" },
  ]);
  createBookingSafe.mockImplementation(
    async (_db: unknown, input: { clientId: string }) => ({
      ok: true,
      booking: {
        id: `booking-${suffix}`,
        client: { name: "Cliente reserva" },
        barber: { name: barber.name },
        clientId: input.clientId,
      },
    })
  );
  settleWaitlistForBooking.mockResolvedValue(0);

  return { tenant, barber, service };
}

function payload(
  barberId: string,
  serviceId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    clientName: "Nombre señuelo",
    clientPhone: KNOWN_PHONE,
    barberId,
    serviceId,
    startIso: START,
    note: "",
    ...overrides,
  };
}

beforeEach(() => {
  getTenantContextStrict.mockReset();
  availableSlots.mockReset();
  createBookingSafe.mockReset();
  settleWaitlistForBooking.mockReset();
  logAudit.mockReset();
  revalidatePath.mockReset();
});

describe("createBooking: privacidad teléfono → identidad", () => {
  it("un barber sin permiso no reutiliza por teléfono ni revela el nombre real", async () => {
    const { tenant, barber, service } = await setupContext("barber");
    const existing = await prisma.client.create({
      data: {
        tenantId: tenant.id,
        name: "Identidad privada centinela",
        phone: KNOWN_PHONE,
      },
    });

    const result = await createBooking(payload(barber.id, service.id));

    expect(result.ok).toBe(false);
    expect("error" in result ? result.error : "").not.toContain(existing.name);
    expect("error" in result ? result.error : "").not.toContain(KNOWN_PHONE);
    expect(createBookingSafe).not.toHaveBeenCalled();
    expect(await prisma.client.count({ where: { tenantId: tenant.id } })).toBe(1);
  });

  it("un owner puede reutilizar el cliente por teléfono sin duplicarlo", async () => {
    const { tenant, barber, service } = await setupContext("owner");
    const existing = await prisma.client.create({
      data: {
        tenantId: tenant.id,
        name: "Cliente existente",
        phone: KNOWN_PHONE,
      },
    });

    const result = await createBooking(payload(barber.id, service.id));

    expect(result.ok).toBe(true);
    expect(createBookingSafe).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ clientId: existing.id })
    );
    expect(await prisma.client.count({ where: { tenantId: tenant.id } })).toBe(1);
  });

  it("un barber sin permiso sí puede crear una ficha realmente nueva", async () => {
    const { tenant, barber, service } = await setupContext("barber");

    const result = await createBooking(
      payload(barber.id, service.id, { clientPhone: "+34611111111" })
    );

    expect(result.ok).toBe(true);
    const created = await prisma.client.findFirstOrThrow({
      where: { tenantId: tenant.id, phone: "+34611111111" },
    });
    expect(created.name).toBe("Nombre señuelo");
    expect(createBookingSafe).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ clientId: created.id })
    );
  });
});

describe("createBooking: validación server-side del hueco", () => {
  it("rechaza campos de transporte no permitidos", async () => {
    const { barber, service } = await setupContext("owner");

    const result = await createBooking(
      payload(barber.id, service.id, { source: "inyectado" })
    );

    expect(result.ok).toBe(false);
    expect(availableSlots).not.toHaveBeenCalled();
    expect(createBookingSafe).not.toHaveBeenCalled();
  });

  it("no crea cliente ni reserva cuando el hueco ya no es válido", async () => {
    const { tenant, barber, service } = await setupContext("owner");
    availableSlots.mockResolvedValue([]);

    const result = await createBooking(
      payload(barber.id, service.id, { clientPhone: "+34622222222" })
    );

    expect(result).toMatchObject({ ok: false });
    expect(await prisma.client.count({ where: { tenantId: tenant.id } })).toBe(0);
    expect(createBookingSafe).not.toHaveBeenCalled();
  });
});
