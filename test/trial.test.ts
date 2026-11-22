import { describe, it, expect, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { trialBanner, trialDaysLeft, runTrialChecks, trialEndFrom } from "@/lib/trial";
import { updateTenantAdminCore } from "@/lib/tenants";

const NOW = new Date("2026-11-22T12:00:00Z");
const inDays = (d: number) => new Date(NOW.getTime() + d * 86400000);

beforeEach(async () => {
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "tr-" } } });
});

describe("periodo de prueba", () => {
  it("días que quedan", () => {
    expect(trialDaysLeft(inDays(5), NOW)).toBe(5);
    expect(trialDaysLeft(inDays(0.4), NOW)).toBe(1);
    expect(trialDaysLeft(inDays(-2), NOW)).toBe(-2);
    expect(trialEndFrom(NOW, 14)).toEqual(inDays(14));
  });

  it("aviso del panel solo la última semana y si sigue en prueba", () => {
    expect(trialBanner({ status: "active", trialEndsAt: inDays(2) }, NOW)).toBeNull();
    expect(trialBanner({ status: "trial", trialEndsAt: null }, NOW)).toBeNull();
    expect(trialBanner({ status: "trial", trialEndsAt: inDays(10) }, NOW)).toBeNull();
    expect(trialBanner({ status: "trial", trialEndsAt: inDays(5) }, NOW)).toMatchObject({ tone: "info", text: expect.stringContaining("quedan 5 días") });
    expect(trialBanner({ status: "trial", trialEndsAt: inDays(1) }, NOW)).toMatchObject({ tone: "warn", text: expect.stringContaining("queda 1 día") });
    expect(trialBanner({ status: "trial", trialEndsAt: inDays(-3) }, NOW)?.tone).toBe("over");
  });

  it("avisa al admin una sola vez cuando vence", async () => {
    const t = await prisma.tenant.create({ data: { slug: "tr-" + Math.random().toString(36).slice(2), name: "Barbería Prueba", status: "trial", trialEndsAt: inDays(-1) } });
    await prisma.tenant.create({ data: { slug: "tr-" + Math.random().toString(36).slice(2), name: "Barbería Pagando", status: "active", trialEndsAt: inDays(-1) } });
    const notify = vi.fn(async (_text: string) => {});
    await runTrialChecks(NOW, notify);
    await runTrialChecks(NOW, notify);
    const mine = notify.mock.calls.filter(([text]) => String(text).includes("Barbería"));
    expect(mine).toHaveLength(1);
    expect(String(mine[0][0])).toContain("Barbería Prueba");
    expect((await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).trialNotified).toBe(true);
  });

  it("el admin cambia la fecha: se guarda al final del día y se vuelve a avisar", async () => {
    const t = await prisma.tenant.create({ data: { slug: "tr-" + Math.random().toString(36).slice(2), name: "Barbería Fecha", status: "trial", trialNotified: true } });
    expect(await updateTenantAdminCore(t.id, { trialEndsAt: "2026-12-01" }, "admin@test")).toEqual({ ok: true });
    const after = await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } });
    expect(after.trialEndsAt?.toISOString()).toBe("2026-12-01T22:59:59.999Z");
    expect(after.trialNotified).toBe(false);
    expect(await updateTenantAdminCore(t.id, { trialEndsAt: "1-12-2026" }, "admin@test")).toMatchObject({ ok: false });
    expect(await updateTenantAdminCore(t.id, { trialEndsAt: null }, "admin@test")).toEqual({ ok: true });
    expect((await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).trialEndsAt).toBeNull();
  });
});
