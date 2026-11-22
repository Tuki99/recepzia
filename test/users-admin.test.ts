import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../lib/db";
import { createUserCore, updateUserCore, resetPasswordCore, changeOwnPasswordCore, resetBarberPasswordCore } from "../lib/users";
import bcrypt from "bcryptjs";

let tenantId: string;
const stamp = Date.now();

beforeAll(async () => {
  const t = await prisma.tenant.create({ data: { name: "Users Test", slug: `users-test-${stamp}` } });
  tenantId = t.id;
});

describe("createUserCore", () => {
  it("owner sin tenant → rechaza", async () => {
    const r = await createUserCore({ email: `o1-${stamp}@x.com`, name: "O", role: "owner", actor: "test" });
    expect(r.ok).toBe(false);
  });

  it("owner con tenant → crea con contraseña autogenerada fuerte y hasheada", async () => {
    const r = await createUserCore({ email: `O2-${stamp}@X.com`, name: "Dueña", role: "owner", tenantId, actor: "test" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.password.length).toBeGreaterThanOrEqual(14);
    const u = await prisma.user.findUnique({ where: { id: r.id } });
    expect(u?.email).toBe(`o2-${stamp}@x.com`); // normalizado
    expect(u?.passwordHash).not.toBe(r.password);
    expect(bcrypt.compareSync(r.password, u!.passwordHash)).toBe(true);
  });

  it("admin → tenantId null aunque se pase", async () => {
    const r = await createUserCore({ email: `a1-${stamp}@x.com`, name: "A", role: "admin", tenantId, actor: "test" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const u = await prisma.user.findUnique({ where: { id: r.id } });
    expect(u?.tenantId).toBeNull();
  });

  it("email duplicado → rechaza", async () => {
    const r = await createUserCore({ email: `o2-${stamp}@x.com`, name: "Dup", role: "owner", tenantId, actor: "test" });
    expect(r.ok).toBe(false);
  });
});

describe("updateUserCore / resetPasswordCore", () => {
  it("desactivar revoca sesiones (tokenVersion sube)", async () => {
    const r = await createUserCore({ email: `o3-${stamp}@x.com`, name: "O3", role: "owner", tenantId, actor: "test" });
    if (!r.ok) throw new Error("setup");
    const before = await prisma.user.findUnique({ where: { id: r.id } });
    const upd = await updateUserCore(r.id, { active: false }, "test");
    expect(upd.ok).toBe(true);
    const after = await prisma.user.findUnique({ where: { id: r.id } });
    expect(after?.active).toBe(false);
    expect(after?.tokenVersion).toBe((before?.tokenVersion ?? 0) + 1);
  });

  it("changeOwnPasswordCore: exige la actual, valida longitud y revoca sesiones", async () => {
    const r = await createUserCore({ email: `o5-${stamp}@x.com`, name: "O5", role: "owner", tenantId, actor: "test" });
    if (!r.ok) throw new Error("setup");
    const wrong = await changeOwnPasswordCore(r.id, "no-es-esta", "nueva-clave-larga");
    expect(wrong.ok).toBe(false);
    const short = await changeOwnPasswordCore(r.id, r.password, "corta");
    expect(short.ok).toBe(false);
    const before = await prisma.user.findUnique({ where: { id: r.id } });
    const ok = await changeOwnPasswordCore(r.id, r.password, "nueva-clave-larga");
    expect(ok.ok).toBe(true);
    const after = await prisma.user.findUnique({ where: { id: r.id } });
    expect(bcrypt.compareSync("nueva-clave-larga", after!.passwordHash)).toBe(true);
    expect(after?.tokenVersion).toBe((before?.tokenVersion ?? 0) + 1);
  });

  it("resetBarberPasswordCore: scoped al tenant y one-time válida", async () => {
    const barber = await prisma.barber.create({ data: { tenantId, name: "Barb Reset" } });
    const bu = await createUserCore({ email: `b1-${stamp}@x.com`, name: "B", role: "barber", tenantId, actor: "test" });
    if (!bu.ok) throw new Error("setup");
    await prisma.user.update({ where: { id: bu.id }, data: { barberId: barber.id } });

    const otherTenant = await prisma.tenant.create({ data: { name: "Otro", slug: `users-test-b-${stamp}` } });
    const crossTenant = await resetBarberPasswordCore(otherTenant.id, barber.id, "test");
    expect(crossTenant.ok).toBe(false); // un dueño ajeno no puede resetear este barbero

    const res = await resetBarberPasswordCore(tenantId, barber.id, "test");
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = await prisma.user.findUnique({ where: { id: bu.id } });
    expect(bcrypt.compareSync(res.password, after!.passwordHash)).toBe(true);
  });

  it("reset genera contraseña nueva válida y revoca sesiones", async () => {
    const r = await createUserCore({ email: `o4-${stamp}@x.com`, name: "O4", role: "owner", tenantId, actor: "test" });
    if (!r.ok) throw new Error("setup");
    const before = await prisma.user.findUnique({ where: { id: r.id } });
    const reset = await resetPasswordCore(r.id, "test");
    expect(reset.ok).toBe(true);
    if (!reset.ok) return;
    expect(reset.password).not.toBe(r.password);
    const after = await prisma.user.findUnique({ where: { id: r.id } });
    expect(bcrypt.compareSync(reset.password, after!.passwordHash)).toBe(true);
    expect(after?.tokenVersion).toBe((before?.tokenVersion ?? 0) + 1);
  });
});
