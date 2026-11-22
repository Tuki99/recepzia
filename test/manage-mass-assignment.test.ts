import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const getTenantContextStrict = vi.hoisted(() => vi.fn());
const logAudit = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/lib/ctx", () => ({ getTenantContextStrict }));
vi.mock("@/lib/audit", () => ({ logAudit }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { updateService, updateTenantSettings } from "@/app/actions/manage";

async function tenantContext(role: "owner" | "barber" = "owner") {
  const suffix = Math.random().toString(36).slice(2);
  const tenant = await prisma.tenant.create({
    data: {
      slug: `mass-${suffix}`,
      name: "Original",
      status: "paused",
      plan: "ruby",
      mrrCents: 9900,
    },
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
      barberId: role === "barber" ? `barber-${suffix}` : null,
    },
  });

  return tenant;
}

beforeEach(() => {
  getTenantContextStrict.mockReset();
  logAudit.mockReset();
  revalidatePath.mockReset();
});

describe("updateTenantSettings: frontera runtime estricta", () => {
  it("rechaza campos administrativos y nested writes sin aplicar ni la parte legítima", async () => {
    const tenant = await tenantContext();

    const result = await updateTenantSettings({
      name: "Nombre inyectado",
      status: "active",
      plan: "ruby_pro",
      mrrCents: 0,
      botDailyLimit: 0,
      users: { deleteMany: {} },
    });

    expect(result.ok).toBe(false);
    const stored = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.id } });
    expect(stored.name).toBe("Original");
    expect(stored.status).toBe("paused");
    expect(stored.plan).toBe("ruby");
    expect(stored.mrrCents).toBe(9900);
    expect(stored.botDailyLimit).toBeNull();
    expect(logAudit).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("rechaza secretos e identificadores fuera de la allowlist", async () => {
    const tenant = await tenantContext();

    const result = await updateTenantSettings({
      id: "otro-id",
      slug: "otro-slug",
      waAccessToken: "no-debe-entrar",
      waAppSecret: "no-debe-entrar",
      telegramChatId: "no-debe-entrar",
    });

    expect(result.ok).toBe(false);
    const stored = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.id } });
    expect(stored.id).toBe(tenant.id);
    expect(stored.slug).toBe(tenant.slug);
    expect(stored.waAccessToken).toBe("");
    expect(stored.waAppSecret).toBe("");
    expect(stored.telegramChatId).toBe("");
  });

  it("acepta el payload legítimo del formulario y descarta telegramLinked", async () => {
    const tenant = await tenantContext();

    const result = await updateTenantSettings({
      name: "  Nombre válido  ",
      tagline: "Tu estilo, a tu hora",
      phone: "+34 600 000 000",
      address: "Calle Prueba 1",
      city: "Zaragoza",
      primaryColor: "#2C547E",
      accentColor: "#abcdef",
      waitlistEnabled: true,
      depositEnabled: false,
      barberSeesRevenue: true,
      barberSeesAllCalendars: false,
      barberCanEditClients: true,
      barberCanManageOwnSchedule: true,
      barberCanCreateBookings: true,
      barberSeesClientPhones: false,
      loyaltyEnabled: true,
      loyaltyTarget: 8,
      loyaltyReward: "Corte gratis",
      autoBlockAbuse: true,
      digestEnabled: true,
      digestPhone: "+34 611 111 111",
      digestHour: 21,
      reminderHours: "24,2",
      botName: "Rubi",
      botTone: "cercano",
      botGreeting: "Hola",
      botPersona: "Sé amable",
      botSchedule: '[{"d":1,"de":"09:00","a":"18:00"}]',
      botClosedMessage: "Ahora estamos cerrados",
      bookingMinLeadMin: 60,
      cancelWindowHours: 4,
      offerTtlMin: 30,
      telegramLinked: true,
    });

    expect(result).toEqual({ ok: true });
    const stored = await prisma.tenant.findUniqueOrThrow({ where: { id: tenant.id } });
    expect(stored.name).toBe("Nombre válido");
    expect(stored.primaryColor).toBe("#2C547E");
    expect(stored.barberSeesClientPhones).toBe(false);
    expect(stored.reminderHours).toBe("[24,2]");
    expect(stored.botSchedule).toBe('[{"d":1,"de":"09:00","a":"18:00"}]');
    expect(stored.offerTtlMin).toBe(30);
    expect(logAudit).toHaveBeenCalledOnce();
  });

  it("rechaza no-ops y un nested write aunque sea el único campo", async () => {
    await tenantContext();

    expect(await updateTenantSettings({})).toMatchObject({ ok: false });
    expect(
      await updateTenantSettings({ telegramLinked: true })
    ).toMatchObject({ ok: false });
    expect(
      await updateTenantSettings({ users: { deleteMany: {} } })
    ).toMatchObject({ ok: false });
    expect(logAudit).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("updateService: patch permitido y aislamiento", () => {
  it("rechaza mover o reescribir un servicio mediante campos no permitidos", async () => {
    const tenantA = await tenantContext();
    const tenantB = await prisma.tenant.create({
      data: { slug: `mass-b-${Math.random().toString(36).slice(2)}`, name: "B" },
    });
    const service = await prisma.service.create({
      data: {
        tenantId: tenantA.id,
        name: "Corte",
        priceCents: 2000,
        durationMin: 30,
      },
    });

    const result = await updateService(service.id, {
      priceCents: 1,
      tenantId: tenantB.id,
      name: "Inyectado",
      active: false,
    });

    expect(result.ok).toBe(false);
    const stored = await prisma.service.findUniqueOrThrow({ where: { id: service.id } });
    expect(stored.tenantId).toBe(tenantA.id);
    expect(stored.name).toBe("Corte");
    expect(stored.active).toBe(true);
    expect(stored.priceCents).toBe(2000);
  });

  it("actualiza sólo precio y duración, y no alcanza servicios de otro tenant", async () => {
    const tenantA = await tenantContext();
    const serviceA = await prisma.service.create({
      data: {
        tenantId: tenantA.id,
        name: "Corte",
        priceCents: 2000,
        durationMin: 30,
      },
    });
    const result = await updateService(serviceA.id, {
      priceCents: 2500,
      durationMin: 45,
    });

    expect(result).toEqual({ ok: true });
    const updated = await prisma.service.findUniqueOrThrow({ where: { id: serviceA.id } });
    expect(updated.priceCents).toBe(2500);
    expect(updated.durationMin).toBe(45);
    expect(updated.name).toBe("Corte");

    const tenantB = await prisma.tenant.create({
      data: { slug: `mass-b-${Math.random().toString(36).slice(2)}`, name: "B" },
    });
    const serviceB = await prisma.service.create({
      data: { tenantId: tenantB.id, name: "Barba", priceCents: 1800 },
    });
    const crossTenant = await updateService(serviceB.id, { priceCents: 1 });

    expect(crossTenant.ok).toBe(false);
    expect(
      (await prisma.service.findUniqueOrThrow({ where: { id: serviceB.id } }))
        .priceCents
    ).toBe(1800);
  });

  it("mantiene la autorización owner antes de validar o escribir", async () => {
    await tenantContext("barber");

    await expect(updateTenantSettings({ name: "No" })).rejects.toThrow(
      "forbidden"
    );
    await expect(updateService("service-id", { priceCents: 1 })).rejects.toThrow(
      "forbidden"
    );
    expect(logAudit).not.toHaveBeenCalled();
  });

  it.each([
    [{ priceCents: -1 }],
    [{ priceCents: 1.5 }],
    [{ priceCents: 1_000_001 }],
    [{ durationMin: 0 }],
    [{ durationMin: 1.5 }],
    [{ durationMin: 601 }],
    [{}],
  ])("rechaza límites o patches de servicio inválidos: %j", async (patch) => {
    const tenant = await tenantContext();
    const service = await prisma.service.create({
      data: {
        tenantId: tenant.id,
        name: "Corte",
        priceCents: 2000,
        durationMin: 30,
      },
    });

    expect(await updateService(service.id, patch)).toMatchObject({ ok: false });
    const stored = await prisma.service.findUniqueOrThrow({
      where: { id: service.id },
    });
    expect(stored.priceCents).toBe(2000);
    expect(stored.durationMin).toBe(30);
  });

  it("rechaza identificadores de servicio inválidos antes de Prisma", async () => {
    await tenantContext();

    expect(await updateService("", { priceCents: 1000 })).toMatchObject({
      ok: false,
    });
    expect(
      await updateService("x".repeat(192), { priceCents: 1000 })
    ).toMatchObject({ ok: false });
  });
});

describe("feedback de la interfaz de ajustes", () => {
  it("sólo confirma guardado cuando la acción responde ok", () => {
    const source = readFileSync(
      resolve(__dirname, "../components/settings/SettingsForm.tsx"),
      "utf8"
    );

    expect(source).toContain("const result = await updateTenantSettings(s)");
    expect(source).toContain("if (!result.ok)");
    expect(source).toContain("desc: result.error");
    expect(source.indexOf("if (!result.ok)")).toBeLessThan(
      source.indexOf("setSaved(true)")
    );
  });
});
