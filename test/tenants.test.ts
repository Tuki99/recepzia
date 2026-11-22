import { describe, it, expect, beforeEach } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { createTenantFull } from "@/lib/tenants";

const INPUT = {
  name: "Barbería Wizard",
  city: "Zaragoza",
  services: [
    { name: "Corte", durationMin: 30, priceEur: 15 },
    { name: "Barba", durationMin: 20, priceEur: 10 },
  ],
  barbers: [
    { name: "Leo", serviceNames: ["Corte", "Barba"], week: [{ weekday: 1, startMin: 570, endMin: 1170 }, { weekday: 2, startMin: 570, endMin: 1170 }] },
    { name: "Max", serviceNames: [], week: [{ weekday: 3, startMin: 600, endMin: 1200 }] }, // sin selección → todos
  ],
  owner: { name: "Dueño W", email: "wizard@test.com" },
};

beforeEach(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: "wizard" } } });
  await prisma.schedule.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.service.deleteMany();
  await prisma.tenant.deleteMany({ where: { name: { contains: "Wizard" } } });
});

describe("createTenantFull", () => {
  it("crea la estructura completa y la contraseña generada hace login", async () => {
    const res = await createTenantFull(structuredClone(INPUT));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.generatedPassword.length).toBe(14);

    const t = await prisma.tenant.findUnique({ where: { id: res.tenantId } });
    expect(t?.status).toBe("trial");
    expect(await prisma.service.count({ where: { tenantId: res.tenantId } })).toBe(2);
    const barbers = await prisma.barber.findMany({ where: { tenantId: res.tenantId }, include: { services: true } });
    expect(barbers.length).toBe(2);
    expect(barbers.find((b) => b.name === "Max")?.services.length).toBe(2); // sin selección → todos
    expect(await prisma.schedule.count({ where: { tenantId: res.tenantId } })).toBe(3);

    const user = await prisma.user.findUnique({ where: { email: "wizard@test.com" } });
    expect(user?.role).toBe("owner");
    expect(user?.tenantId).toBe(res.tenantId);
    expect(await bcrypt.compare(res.generatedPassword, user!.passwordHash)).toBe(true);
  });

  it("email duplicado → error legible sin crear nada", async () => {
    const r1 = await createTenantFull(structuredClone(INPUT));
    expect(r1.ok).toBe(true);
    const before = await prisma.tenant.count();
    const r2 = await createTenantFull(structuredClone(INPUT));
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.error).toContain("wizard@test.com");
    expect(await prisma.tenant.count()).toBe(before);
  });

  it("slug único con nombres repetidos", async () => {
    const a = await createTenantFull({ ...structuredClone(INPUT), owner: { name: "A", email: "wizard-a@test.com" } });
    const b = await createTenantFull({ ...structuredClone(INPUT), owner: { name: "B", email: "wizard-b@test.com" } });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(a.slug).not.toBe(b.slug);
  });

  it("valida entradas: sin servicios o email malo → error", async () => {
    expect((await createTenantFull({ ...structuredClone(INPUT), services: [] })).ok).toBe(false);
    expect((await createTenantFull({ ...structuredClone(INPUT), owner: { name: "X", email: "no-email" } })).ok).toBe(false);
  });
});
