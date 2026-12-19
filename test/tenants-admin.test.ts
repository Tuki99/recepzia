import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../lib/db";
import { createTenantFull, updateTenantAdminCore, deleteTenantCore } from "../lib/tenants";

const stamp = Date.now();
let tenantId: string;
let slug: string;

beforeAll(async () => {
  const r = await createTenantFull({
    name: `Borrable ${stamp}`,
    city: "Test",
    phone: "",
    address: "",
    services: [{ name: "Corte", durationMin: 30, priceEur: 15 }],
    barbers: [{ name: "Uno", serviceNames: ["Corte"], week: [{ weekday: 1, startMin: 540, endMin: 1080 }] }],
    owner: { name: "Dueño", email: `del-${stamp}@x.com` },
  });
  if (!("ok" in r) || !r.ok) throw new Error("setup: " + JSON.stringify(r));
  tenantId = (r as { tenantId: string }).tenantId;
  const t = await prisma.tenant.findUnique({ where: { id: tenantId } });
  slug = t!.slug;
});

describe("updateTenantAdminCore", () => {
  it("valida plan/status/precio y aplica cambios", async () => {
    expect((await updateTenantAdminCore(tenantId, { plan: "premium" }, "t")).ok).toBe(false);
    expect((await updateTenantAdminCore(tenantId, { status: "zombie" }, "t")).ok).toBe(false);
    expect((await updateTenantAdminCore(tenantId, { mrrCents: -5 }, "t")).ok).toBe(false);
    expect((await updateTenantAdminCore(tenantId, { templates: "{no json" }, "t")).ok).toBe(false);
    const ok = await updateTenantAdminCore(tenantId, { plan: "dental", mrrCents: 14900, status: "churned", botDailyLimit: 50, templates: '{"offer":"oferta_hueco"}' }, "t");
    expect(ok.ok).toBe(true);
    const t = await prisma.tenant.findUnique({ where: { id: tenantId } });
    expect(t?.plan).toBe("dental");
    expect(t?.mrrCents).toBe(14900);
    expect(t?.status).toBe("churned");
    expect(t?.botDailyLimit).toBe(50);
  });
});

describe("deleteTenantCore", () => {
  it("exige el slug exacto y borra TODO el tenant", async () => {
    const bad = await deleteTenantCore(tenantId, "slug-equivocado", "t");
    expect(bad.ok).toBe(false);
    expect(await prisma.tenant.findUnique({ where: { id: tenantId } })).not.toBeNull();

    const ok = await deleteTenantCore(tenantId, slug, "t");
    expect(ok.ok).toBe(true);
    expect(await prisma.tenant.findUnique({ where: { id: tenantId } })).toBeNull();
    expect(await prisma.user.count({ where: { tenantId } })).toBe(0);
    expect(await prisma.barber.count({ where: { tenantId } })).toBe(0);
    expect(await prisma.service.count({ where: { tenantId } })).toBe(0);
    expect(await prisma.booking.count({ where: { tenantId } })).toBe(0);
  });
});

describe("fin de prueba al guardar la ficha", () => {
  it("guardar con la misma fecha no reinicia el aviso; cambiarla sí", async () => {
    const r = await createTenantFull({
      name: `Prueba fecha ${stamp}`,
      city: "Test",
      phone: "",
      address: "",
      services: [{ name: "Corte", durationMin: 30, priceEur: 15 }],
      barbers: [{ name: "Uno", serviceNames: ["Corte"], week: [{ weekday: 1, startMin: 540, endMin: 1080 }] }],
      owner: { name: "Dueño", email: `fecha-${stamp}@x.com` },
    });
    if (!("ok" in r) || !r.ok) throw new Error("setup: " + JSON.stringify(r));
    const id = (r as { tenantId: string }).tenantId;
    const dia = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(d) : "");

    expect((await updateTenantAdminCore(id, { trialEndsAt: "2027-01-02" }, "t")).ok).toBe(true);
    await prisma.tenant.update({ where: { id }, data: { trialNotified: true } });
    const antes = await prisma.tenant.findUnique({ where: { id } });
    expect((await updateTenantAdminCore(id, { name: antes!.name, trialEndsAt: "2027-01-02" }, "t")).ok).toBe(true);
    const igual = await prisma.tenant.findUnique({ where: { id } });
    expect(igual?.trialNotified).toBe(true);
    expect(igual?.trialEndsAt?.getTime()).toBe(antes?.trialEndsAt?.getTime());

    expect((await updateTenantAdminCore(id, { trialEndsAt: "2027-01-05" }, "t")).ok).toBe(true);
    const nueva = await prisma.tenant.findUnique({ where: { id } });
    expect(nueva?.trialNotified).toBe(false);
    expect(dia(nueva?.trialEndsAt)).toBe("2027-01-05");
    await prisma.tenant.delete({ where: { id } }).catch(() => {});
  });
});
