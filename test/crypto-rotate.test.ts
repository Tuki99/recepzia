import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { deriveKey, encryptSecretWith, decryptSecretWith } from "@/lib/crypto";
import { rotateEncryptionKey } from "@/lib/crypto-rotate";

const OLD = deriveKey("clave-vieja-de-prueba");
const NEW = deriveKey("b".repeat(64));

beforeEach(async () => {
  await prisma.systemSetting.deleteMany({ where: { key: { startsWith: "test.rot." } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: "rot-" } } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "rot-" } } });
});

async function seed() {
  const t = await prisma.tenant.create({
    data: { slug: "rot-" + Math.random().toString(36).slice(2), name: "t", waAccessToken: encryptSecretWith(OLD, "token-meta"), waAppSecret: encryptSecretWith(OLD, "app-secret") },
  });
  const u = await prisma.user.create({
    data: { email: "rot-" + Math.random().toString(36).slice(2) + "@x.es", name: "u", passwordHash: "x", totpSecret: encryptSecretWith(OLD, "TOTPBASE32") },
  });
  await prisma.systemSetting.create({ data: { key: "test.rot.secret", value: encryptSecretWith(OLD, "sk-prueba") } });
  await prisma.systemSetting.create({ data: { key: "test.rot.plain", value: "texto normal" } });
  return { t, u };
}

describe("rotación de ENCRYPTION_KEY", () => {
  it("simulación: cuenta pero no escribe", async () => {
    const { t } = await seed();
    const s = await rotateEncryptionKey(prisma, OLD, NEW, { apply: false });
    expect(s.rotated).toBe(4);
    expect(s.applied).toBe(false);
    const row = await prisma.tenant.findUnique({ where: { id: t.id } });
    expect(decryptSecretWith(OLD, row!.waAccessToken)).toBe("token-meta");
  });

  it("--apply: todo queda con la clave nueva, el valor es el mismo y la vieja ya no sirve", async () => {
    const { t, u } = await seed();
    const s = await rotateEncryptionKey(prisma, OLD, NEW, { apply: true });
    expect(s.applied).toBe(true);
    const tr = await prisma.tenant.findUnique({ where: { id: t.id } });
    const ur = await prisma.user.findUnique({ where: { id: u.id } });
    const sr = await prisma.systemSetting.findUnique({ where: { key: "test.rot.secret" } });
    const pr = await prisma.systemSetting.findUnique({ where: { key: "test.rot.plain" } });
    expect(decryptSecretWith(NEW, tr!.waAccessToken)).toBe("token-meta");
    expect(decryptSecretWith(NEW, tr!.waAppSecret)).toBe("app-secret");
    expect(decryptSecretWith(NEW, ur!.totpSecret)).toBe("TOTPBASE32");
    expect(decryptSecretWith(NEW, sr!.value)).toBe("sk-prueba");
    expect(pr!.value).toBe("texto normal");
    expect(() => decryptSecretWith(OLD, tr!.waAccessToken)).toThrow();
  });

  it("es idempotente: una segunda pasada no cambia nada", async () => {
    await seed();
    await rotateEncryptionKey(prisma, OLD, NEW, { apply: true });
    const s2 = await rotateEncryptionKey(prisma, OLD, NEW, { apply: true });
    expect(s2.rotated).toBe(0);
    expect(s2.alreadyNew).toBe(4);
  });

  it("si un valor no se descifra con ninguna clave, no escribe nada", async () => {
    const { t } = await seed();
    await prisma.systemSetting.create({ data: { key: "test.rot.otra", value: encryptSecretWith(deriveKey("otra-clave"), "x") } });
    await expect(rotateEncryptionKey(prisma, OLD, NEW, { apply: true })).rejects.toThrow(/No se ha escrito nada/);
    const row = await prisma.tenant.findUnique({ where: { id: t.id } });
    expect(decryptSecretWith(OLD, row!.waAccessToken)).toBe("token-meta");
  });

  it("rechaza clave nueva igual a la vieja", async () => {
    await expect(rotateEncryptionKey(prisma, OLD, OLD, { apply: false })).rejects.toThrow(/igual/);
  });
});
