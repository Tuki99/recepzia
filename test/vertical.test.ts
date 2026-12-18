import { describe, expect, it } from "vitest";
import { VERTICALS, verticalOf } from "../lib/vertical";

describe("verticales", () => {
  it("incluye los sectores que vende la web", () => {
    for (const k of ["barberia", "peluqueria", "estetica", "unas", "cejas", "tatuaje", "taller",
      "fisio", "podologia", "dental", "clinica", "veterinaria", "peluqueria_canina", "otro"]) {
      expect(VERTICALS[k], k).toBeDefined();
    }
  });

  it("cada sector está completo y su clave coincide", () => {
    for (const [k, v] of Object.entries(VERTICALS)) {
      expect(v.key).toBe(k);
      for (const f of ["label", "staffSingular", "staffPlural", "staffTitleDefault", "serviceCategoryDefault", "emoji", "icon", "serviceExamples"] as const) {
        expect(v[f], `${k}.${f}`).toBeTruthy();
      }
      expect(v.wizardServices.length, k).toBeGreaterThan(0);
      for (const s of v.wizardServices) {
        expect(s.name).toBeTruthy();
        expect(s.durationMin).toBeGreaterThan(0);
        expect(s.priceEur).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("un sector desconocido cae en barbería", () => {
    expect(verticalOf({ vertical: "no-existe" }).key).toBe("barberia");
  });
});
