import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";

async function mkTenant(slug: string) {
  return prisma.tenant.create({ data: { slug, name: slug } });
}

beforeEach(async () => {
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("tenant-db: aislamiento por tenant", () => {
  it("findMany nunca ve datos de otra barbería", async () => {
    const A = await mkTenant("a");
    const B = await mkTenant("b");
    await prisma.client.create({ data: { tenantId: A.id, name: "Ana", phone: "+34600000001" } });

    expect(await tenantDb(B.id).client.findMany()).toHaveLength(0);
    expect(await tenantDb(A.id).client.findMany()).toHaveLength(1);
  });

  it("create inyecta el tenantId aunque no se pase", async () => {
    const A = await mkTenant("a");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const c = await tenantDb(A.id).client.create({ data: { name: "Bea", phone: "+34600000002" } as any });
    expect(c.tenantId).toBe(A.id);
  });

  it("updateMany no puede tocar filas de otra barbería (inyecta tenantId en el where)", async () => {
    const A = await mkTenant("a");
    const B = await mkTenant("b");
    const cA = await prisma.client.create({ data: { tenantId: A.id, name: "Ana", phone: "+34600000003" } });

    const res = await tenantDb(B.id).client.updateMany({ where: { id: cA.id }, data: { name: "HACKED" } });
    expect(res.count).toBe(0);
    const still = await prisma.client.findUnique({ where: { id: cA.id } });
    expect(still?.name).toBe("Ana");
  });

  it("update/delete de registro único están PROHIBIDOS (fail-fast, no dependen de convención)", async () => {
    const A = await mkTenant("a");
    const cA = await prisma.client.create({ data: { tenantId: A.id, name: "Ana", phone: "+34600000004" } });
    const dbA = tenantDb(A.id);
    await expect(dbA.client.update({ where: { id: cA.id }, data: { name: "x" } })).rejects.toThrow(/no permitida/);
    await expect(dbA.client.delete({ where: { id: cA.id } })).rejects.toThrow(/no permitida/);
  });
});
