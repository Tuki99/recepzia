import { describe, expect, it } from "vitest";
import { toWhatsAppFormat } from "../lib/wa/format";

describe("toWhatsAppFormat", () => {
  it("convierte **negrita** de Markdown en *negrita* de WhatsApp", () => {
    const md = "- **Servicio:** Corte\n- **Precio:** 15€";
    expect(toWhatsAppFormat(md)).toBe("- *Servicio:* Corte\n- *Precio:* 15€");
  });
  it("deja intacto el formato que ya es de WhatsApp", () => {
    const wa = "¡Listo! *Lucía* a las 19:15 _(30 min)_ 💈";
    expect(toWhatsAppFormat(wa)).toBe(wa);
  });
  it("no une negritas entre líneas distintas", () => {
    expect(toWhatsAppFormat("**a\nb**")).toBe("**a\nb**");
  });
  it("convierte títulos y __cursiva__", () => {
    expect(toWhatsAppFormat("## Resumen\n__ojo__ con esto")).toBe("*Resumen*\n_ojo_ con esto");
  });
  it("no toca identificadores con guiones bajos", () => {
    expect(toWhatsAppFormat("ref __init__x")).toBe("ref __init__x");
  });
});
