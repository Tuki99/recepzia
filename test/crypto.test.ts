import { describe, it, expect } from "vitest";
import { encryptSecret, decryptSecret, isEncrypted } from "../lib/crypto";

describe("crypto de secretos por-tenant", () => {
  it("roundtrip: cifra y descifra el mismo valor", () => {
    const token = "EAAG-token-de-meta-muy-largo-1234567890";
    const enc = encryptSecret(token);
    expect(enc.startsWith("enc:v1:")).toBe(true);
    expect(enc).not.toContain(token);
    expect(decryptSecret(enc)).toBe(token);
  });

  it("cada cifrado usa IV distinto (no determinista)", () => {
    expect(encryptSecret("x")).not.toBe(encryptSecret("x"));
  });

  it("legado: texto plano sin prefijo se devuelve tal cual", () => {
    expect(decryptSecret("token-antiguo-en-claro")).toBe("token-antiguo-en-claro");
  });

  it("vacíos y nulos devuelven cadena vacía", () => {
    expect(encryptSecret("")).toBe("");
    expect(decryptSecret("")).toBe("");
    expect(decryptSecret(null)).toBe("");
    expect(decryptSecret(undefined)).toBe("");
  });

  it("manipulación del payload rompe la autenticación (GCM)", () => {
    const enc = encryptSecret("secreto");
    const parts = enc.split(":");
    const data = Buffer.from(parts[4], "base64");
    data[0] = data[0] ^ 0xff;
    parts[4] = data.toString("base64");
    expect(() => decryptSecret(parts.join(":"))).toThrow();
  });

  it("isEncrypted distingue cifrado de legado", () => {
    expect(isEncrypted(encryptSecret("a"))).toBe(true);
    expect(isEncrypted("plano")).toBe(false);
    expect(isEncrypted("")).toBe(false);
  });
});
