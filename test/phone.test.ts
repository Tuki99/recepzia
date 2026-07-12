import { describe, it, expect } from "vitest";
import { normalizePhone } from "@/lib/phone";

describe("normalizePhone: colapsa formatos equivalentes a E.164", () => {
  it("los 4 formatos españoles habituales colapsan al mismo E.164", () => {
    const expected = "+34600111222";
    expect(normalizePhone("+34600111222")).toBe(expected);
    expect(normalizePhone("600111222")).toBe(expected); // local, sin prefijo (región ES por defecto)
    expect(normalizePhone("0034 600 111 222")).toBe(expected); // prefijo 00
    expect(normalizePhone("600 11 12 22")).toBe(expected); // con espacios
    expect(normalizePhone("+34 600-111-222")).toBe(expected); // con guiones
  });

  it("número internacional con + explícito se normaliza a su propia región (no ES)", () => {
    expect(normalizePhone("+1 555 123 4567")).toBe("+15551234567");
  });

  it("texto no parseable como teléfono se devuelve TAL CUAL (nunca pierde datos)", () => {
    expect(normalizePhone("abc")).toBe("abc");
    expect(normalizePhone("")).toBe("");
    expect(normalizePhone("   ")).toBe("");
  });

  it("acepta una región distinta explícita", () => {
    expect(normalizePhone("612345678", "MX")).not.toBe("612345678"); // se parsea (formato distinto a ES)
  });
});
