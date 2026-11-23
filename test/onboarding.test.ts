import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { onboardingSteps } from "@/lib/onboarding";

beforeEach(async () => {
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "ob-" } } });
});

async function mk(data: Record<string, unknown> = {}) {
  return prisma.tenant.create({ data: { slug: "ob-" + Math.random().toString(36).slice(2), name: "Barbería Nueva", ...data } });
}

describe("primeros pasos", () => {
  it("barbería recién creada: todo pendiente salvo nada", async () => {
    const t = await mk();
    const steps = await onboardingSteps(tenantDb(t.id), t);
    expect(steps.filter((s) => s.done)).toHaveLength(0);
    expect(steps.find((s) => s.key === "services")?.detail).toContain("Ruby no puede dar citas");
    expect(steps.find((s) => s.key === "whatsapp")?.byRecepzia).toBe(true);
  });

  it("detecta profesionales sin horario y se completa con datos reales", async () => {
    const t = await mk({ phone: "976000000", address: "Calle Mayor 1", waConnected: true, templates: JSON.stringify({ reminder: "recordatorio_cita" }), reviewEnabled: true, reviewUrl: "https://g.page/r/x/review" });
    const svc = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    const ana = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
    await prisma.barberService.create({ data: { barberId: ana.id, serviceId: svc.id } });
    let steps = await onboardingSteps(tenantDb(t.id), t);
    expect(steps.find((s) => s.key === "team")?.done).toBe(false);
    expect(steps.find((s) => s.key === "team")?.detail).toContain("sin horario");
    await prisma.schedule.create({ data: { tenantId: t.id, barberId: ana.id, weekday: 1, startMin: 600, endMin: 1200 } });
    steps = await onboardingSteps(tenantDb(t.id), t);
    expect(steps.every((s) => s.done)).toBe(true);
  });
});
