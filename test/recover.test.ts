import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "../lib/db";
import { createUserCore } from "../lib/users";
import { makeRecoveryToken, verifyRecoveryToken, completeRecovery } from "../lib/recover";
import bcrypt from "bcryptjs";

const stamp = Date.now();
let userId: string;

beforeAll(async () => {
  const t = await prisma.tenant.create({ data: { name: "Recover Test", slug: `recover-${stamp}` } });
  const r = await createUserCore({ email: `rec-${stamp}@x.com`, name: "R", role: "owner", tenantId: t.id, actor: "test" });
  if (!r.ok) throw new Error("setup");
  userId = r.id;
});

describe("recuperación de contraseña", () => {
  it("roundtrip: token válido restablece y queda inválido tras usarse (un solo uso)", async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const token = makeRecoveryToken({ id: userId, tokenVersion: user!.tokenVersion });
    expect(await verifyRecoveryToken(token)).toBe(userId);

    const done = await completeRecovery(token, "clave-recuperada-1");
    expect(done.ok).toBe(true);
    const after = await prisma.user.findUnique({ where: { id: userId } });
    expect(bcrypt.compareSync("clave-recuperada-1", after!.passwordHash)).toBe(true);

    // el mismo token ya no vale (tokenVersion cambió)
    expect(await verifyRecoveryToken(token)).toBeNull();
    const again = await completeRecovery(token, "otra-clave-larga-2");
    expect(again.ok).toBe(false);
  });

  it("token manipulado o corto → inválido; contraseña corta → rechaza sin quemar el token", async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const token = makeRecoveryToken({ id: userId, tokenVersion: user!.tokenVersion });
    expect(await verifyRecoveryToken(token.slice(0, -3) + "abc")).toBeNull();
    expect(await verifyRecoveryToken("basura")).toBeNull();

    const short = await completeRecovery(token, "corta");
    expect(short.ok).toBe(false);
    expect(await verifyRecoveryToken(token)).toBe(userId); // sigue vivo
  });
});
