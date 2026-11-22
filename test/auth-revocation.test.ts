import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { revalidateClaims } from "@/lib/auth";
import type { SessionClaims } from "@/lib/jwt";

async function mkTenantUser(role = "owner", active = true) {
  const t = await prisma.tenant.create({ data: { slug: "t-" + Math.random().toString(36).slice(2), name: "t" } });
  const u = await prisma.user.create({
    data: { email: `u-${Math.random().toString(36).slice(2)}@x.com`, passwordHash: "h", name: "U", role, active, tenantId: t.id },
  });
  return { t, u };
}

function claimsFor(u: { id: string; email: string; name: string; role: string; tenantId: string | null; barberId?: string | null }): SessionClaims {
  return { sub: u.id, email: u.email, name: u.name, role: u.role as SessionClaims["role"], tenantId: u.tenantId, barberId: u.barberId ?? null };
}

beforeEach(async () => {
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
});

describe("revalidateClaims: revocación de JWT contra BD (no basta el decode)", () => {
  it("usuario activo con claims coincidentes → sigue válido", async () => {
    const { u } = await mkTenantUser();
    expect(await revalidateClaims(claimsFor(u))).not.toBeNull();
  });

  it("usuario DESACTIVADO → null (echar a un barbero cierra su sesión al instante)", async () => {
    const { u } = await mkTenantUser();
    await prisma.user.update({ where: { id: u.id }, data: { active: false } });
    expect(await revalidateClaims(claimsFor(u))).toBeNull();
  });

  it("rol DEGRADADO en BD (claim aún dice owner/admin) → null", async () => {
    const { u } = await mkTenantUser("owner");
    await prisma.user.update({ where: { id: u.id }, data: { role: "barber" } });
    expect(await revalidateClaims(claimsFor(u))).toBeNull(); // el claim viejo owner ya no vale
  });

  it("usuario BORRADO → null", async () => {
    const { u } = await mkTenantUser();
    const claims = claimsFor(u);
    await prisma.user.delete({ where: { id: u.id } });
    expect(await revalidateClaims(claims)).toBeNull();
  });

  // --- A5: tokenVersion (falla hasta implementar A5) ---
  it("tokenVersion incrementado en BD invalida el JWT viejo (forzar logout / cambio de contraseña)", async () => {
    const { u } = await mkTenantUser();
    const oldClaims = claimsFor(u); // lleva tokenVersion implícito 0
    // Simula "cerrar todas las sesiones": sube la versión en BD.
    await prisma.user.update({ where: { id: u.id }, data: { tokenVersion: { increment: 1 } } });
    expect(await revalidateClaims(oldClaims)).toBeNull();
  });
});
