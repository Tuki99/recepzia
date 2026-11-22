import { describe, it, expect } from "vitest";
import { tokenizeLine, classifyLine } from "@/lib/richtext";

describe("tokenizeLine", () => {
  it("**negrita** markdown → un token b sin asteriscos", () => {
    expect(tokenizeLine("hola **mundo** ya")).toEqual([
      { t: "text", v: "hola " }, { t: "b", v: "mundo" }, { t: "text", v: " ya" },
    ]);
  });
  it("*negrita* estilo WhatsApp también", () => {
    expect(tokenizeLine("un *dato* clave")).toEqual([
      { t: "text", v: "un " }, { t: "b", v: "dato" }, { t: "text", v: " clave" },
    ]);
  });
  it("no deja asteriscos huérfanos con markdown doble (el bug del dueño)", () => {
    const toks = tokenizeLine("El total es **268 €** este mes");
    expect(toks.map((t) => t.v).join("")).not.toContain("*");
    expect(toks.find((t) => t.t === "b")?.v).toBe("268 €");
  });
  it("_cursiva_ y `código`", () => {
    expect(tokenizeLine("_ojo_ y `code`")).toEqual([
      { t: "i", v: "ojo" }, { t: "text", v: " y " }, { t: "c", v: "code" },
    ]);
  });
  it("texto sin formato se queda intacto", () => {
    expect(tokenizeLine("solo texto normal")).toEqual([{ t: "text", v: "solo texto normal" }]);
  });
});

describe("classifyLine", () => {
  it("títulos ##", () => expect(classifyLine("## Resumen")).toEqual({ kind: "h", content: "Resumen" }));
  it("viñeta -", () => expect(classifyLine("- un punto")).toEqual({ kind: "li", content: "un punto" }));
  it("viñeta •", () => expect(classifyLine("• otro")).toEqual({ kind: "li", content: "otro" }));
  it("párrafo normal", () => expect(classifyLine("frase suelta")).toEqual({ kind: "p", content: "frase suelta" }));
});
