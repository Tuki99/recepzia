import { describe, it, expect } from "vitest";
import { extractIncomingText } from "@/lib/wa/parseIncoming";

describe("extractIncomingText", () => {
  it("mensaje de texto normal -> devuelve el body", () => {
    expect(extractIncomingText({ from: "1", type: "text", text: { body: "hola" } })).toBe("hola");
  });

  it("respuesta de botón interactivo -> devuelve el título del botón (como si el cliente lo hubiera escrito)", () => {
    expect(
      extractIncomingText({ from: "1", type: "interactive", interactive: { type: "button_reply", button_reply: { id: "opt_cancel", title: "Cancelar" } } })
    ).toBe("Cancelar");
  });

  it("respuesta de lista interactiva -> devuelve el título del ítem elegido", () => {
    expect(
      extractIncomingText({ from: "1", type: "interactive", interactive: { type: "list_reply", list_reply: { id: "opt_2", title: "Ver mis citas" } } })
    ).toBe("Ver mis citas");
  });

  it("texto vacío -> null (no se procesa)", () => {
    expect(extractIncomingText({ from: "1", type: "text", text: { body: "" } })).toBeNull();
  });

  it("tipo no soportado (imagen, audio, etc.) -> null, no revienta", () => {
    expect(extractIncomingText({ from: "1", type: "image" })).toBeNull();
  });

  it("interactive sin button_reply ni list_reply -> null", () => {
    expect(extractIncomingText({ from: "1", type: "interactive", interactive: { type: "button_reply" } })).toBeNull();
  });

  it("texto de solo espacios en blanco -> null (mismo criterio que vacío)", () => {
    expect(extractIncomingText({ from: "1", type: "text", text: { body: "   " } })).toBeNull();
  });

  it("interactive con button_reply Y list_reply presentes a la vez (shape inválido pero posible) -> no lanza, usa el primero", () => {
    expect(
      extractIncomingText({
        from: "1",
        type: "interactive",
        interactive: { type: "button_reply", button_reply: { id: "b", title: "Botón" }, list_reply: { id: "l", title: "Lista" } },
      })
    ).toBe("Botón");
  });
});
