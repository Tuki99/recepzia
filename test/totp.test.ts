import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { base32Encode, base32Decode, totpAt, totpStep, verifyTotp, generateTotpSecret, otpauthUri } from "@/lib/totp";
import { verifySecondFactor, needsSecondFactor } from "@/lib/second-factor";

// RFC 6238, anexo B: secreto ASCII «12345678901234567890» (SHA-1).
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP (RFC 6238)", () => {
  it("base32 de ida y vuelta", () => {
    expect(RFC_SECRET).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(RFC_SECRET).toString()).toBe("12345678901234567890");
  });
  it("coincide con los vectores oficiales", () => {
    expect(totpAt(RFC_SECRET, 59_000, 8)).toBe("94287082");
    expect(totpAt(RFC_SECRET, 1111111109_000, 8)).toBe("07081804");
    expect(totpAt(RFC_SECRET, 2000000000_000, 8)).toBe("69279037");
  });
  it("acepta ±30 s de desfase y rechaza códigos viejos o mal formados", () => {
    const t = 1_800_000_000_000;
    const code = totpAt(RFC_SECRET, t);
    expect(verifyTotp(RFC_SECRET, code, t)).toBe(totpStep(t));
    expect(verifyTotp(RFC_SECRET, code, t + 30_000)).not.toBeNull();
    expect(verifyTotp(RFC_SECRET, code, t + 120_000)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12345", t)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef", t)).toBeNull();
  });
  it("secretos nuevos de 160 bits y enlace para la app", () => {
    const s = generateTotpSecret();
    expect(base32Decode(s)).toHaveLength(20);
    expect(otpauthUri(s, "admin@recepzia.com")).toMatch(/^otpauth:\/\/totp\/Recepzia%3Aadmin%40recepzia\.com\?secret=[A-Z2-7]+&issuer=Recepzia/);
  });
});

describe("segundo paso del inicio de sesión", () => {
  const email = "admin-2fa-test@recepzia.com";
  let userId = "";
  const secret = generateTotpSecret();
  beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email } });
    const u = await prisma.user.create({ data: { email, passwordHash: "x", name: "Admin", role: "admin", totpSecret: encryptSecret(secret), totpEnabledAt: new Date() } });
    userId = u.id;
  });

  it("código correcto: devuelve la sesión; el mismo código no vale dos veces", async () => {
    const now = Date.now();
    expect(await needsSecondFactor(userId)).toBe(true);
    const ok = await verifySecondFactor(userId, totpAt(secret, now), now);
    expect(ok.ok && ok.claims.role).toBe("admin");
    const replay = await verifySecondFactor(userId, totpAt(secret, now), now);
    expect(replay.ok).toBe(false);
  });

  it("código incorrecto o cuenta sin verificación activada: no hay sesión", async () => {
    expect((await verifySecondFactor(userId, "000000")).ok).toBe(false);
    await prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: null } });
    expect(await needsSecondFactor(userId)).toBe(false);
    expect((await verifySecondFactor(userId, totpAt(secret))).ok).toBe(false);
  });
});
