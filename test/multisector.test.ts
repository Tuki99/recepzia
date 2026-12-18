// Multisector: un asistente con nombre propio y un subdominio por sector, todos
// sobre la misma app. La marca del login sale del Host sólo si está en la
// lista cerrada; el enlace de recuperar contraseña nunca usa el Host.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  VERTICALS,
  ASSISTANT_NAMES,
  SECTOR_HOSTS,
  assistantNameFor,
  hostForVertical,
  verticalForHost,
} from "@/lib/vertical";
import { brandForHost, recoveryOrigin, NEUTRAL_BRAND } from "@/lib/host-brand";
import { greetingFor, aiNoticeFor, closedMessageFor, toneInstruction, botNameOf } from "@/lib/receptionist";

describe("nombres de asistente por sector", () => {
  it("cada sector tiene nombre, y no se repite ninguno", () => {
    for (const key of Object.keys(VERTICALS)) expect(ASSISTANT_NAMES[key], key).toBeTruthy();
    const names = Object.values(ASSISTANT_NAMES).map((n) => n.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it("los nombres aprobados", () => {
    expect(assistantNameFor("barberia")).toBe("Ruby");
    expect(assistantNameFor("peluqueria")).toBe("Gala");
    expect(assistantNameFor("estetica")).toBe("Vera");
    expect(assistantNameFor("unas")).toBe("Mila");
    expect(assistantNameFor("cejas")).toBe("Lara");
    expect(assistantNameFor("dental")).toBe("Dana");
    expect(assistantNameFor("fisio")).toBe("Nora");
    expect(assistantNameFor("podologia")).toBe("Pilar");
    expect(assistantNameFor("tatuaje")).toBe("Kira");
    expect(assistantNameFor("taller")).toBe("Toni");
    expect(assistantNameFor("veterinaria")).toBe("Luna");
    expect(assistantNameFor("peluqueria_canina")).toBe("Bimba");
    expect(assistantNameFor("clinica")).toBe("Iris");
    expect(assistantNameFor("otro")).toBe("Noa");
  });

  it("sector desconocido o vacío → Ruby (como verticalOf)", () => {
    expect(assistantNameFor(null)).toBe("Ruby");
    expect(assistantNameFor("inventado")).toBe("Ruby");
  });
});

describe("subdominios", () => {
  it("host del sector = nombre del asistente en minúsculas", () => {
    expect(hostForVertical("dental")).toBe("dana.recepzia.com");
    expect(hostForVertical("peluqueria_canina")).toBe("bimba.recepzia.com");
    expect(hostForVertical("barberia")).toBe("ruby.recepzia.com");
    expect(hostForVertical("inventado")).toBe("ruby.recepzia.com");
  });

  it("todos los hosts son etiquetas DNS válidas", () => {
    for (const h of Object.keys(SECTOR_HOSTS)) expect(h).toMatch(/^[a-z0-9-]+\.recepzia\.com$/);
  });

  it("reconoce el host sin puerto, mayúsculas ni punto final", () => {
    expect(verticalForHost("gala.recepzia.com")?.key).toBe("peluqueria");
    expect(verticalForHost("GALA.Recepzia.com:443")?.key).toBe("peluqueria");
    expect(verticalForHost("dana.recepzia.com.")?.key).toBe("dental");
  });

  it("no reconoce hosts fuera de la lista cerrada", () => {
    for (const h of [null, "", "recepzia.com", "www.recepzia.com", "localhost:3000", "dana.recepzia.com.evil.com", "evil-dana.recepzia.com", "dana.recepzia.co", "x.gala.recepzia.com"]) {
      expect(verticalForHost(h), String(h)).toBeNull();
    }
  });

  it("edge/sectores.caddy lista exactamente los hosts de vertical.ts", () => {
    const caddy = readFileSync(resolve(__dirname, "../edge/sectores.caddy"), "utf8");
    const hosts = caddy
      .split("\n")
      .filter((l) => !l.trim().startsWith("#"))
      .join("\n")
      .match(/[a-z0-9-]+\.recepzia\.com/g);
    expect([...new Set(hosts)].sort()).toEqual(Object.keys(SECTOR_HOSTS).sort());
  });
});

describe("marca del login por host", () => {
  it("subdominio de sector → su asistente", () => {
    const b = brandForHost("dana.recepzia.com");
    expect(b).toMatchObject({ vertical: "dental", assistantName: "Dana", sectorLabel: "Clínica dental", title: "Dana · Recepzia" });
  });

  it("host desconocido o falsificado → marca neutra Recepzia, nunca Ruby", () => {
    expect(brandForHost("evil.com")).toEqual(NEUTRAL_BRAND);
    expect(brandForHost(undefined).assistantName).toBe("Recepzia");
  });
});

describe("enlace de recuperar contraseña", () => {
  it("usuario de un negocio → subdominio de su sector", () => {
    expect(recoveryOrigin("fisio", "https://ruby.recepzia.com")).toBe("https://nora.recepzia.com");
    expect(recoveryOrigin("fisio", undefined)).toBe("https://nora.recepzia.com");
  });

  it("sin negocio (admin) → PUBLIC_BASE_URL o ruby", () => {
    expect(recoveryOrigin(null, "https://ruby.recepzia.com")).toBe("https://ruby.recepzia.com");
    expect(recoveryOrigin(null, undefined)).toBe("https://ruby.recepzia.com");
  });

  it("PUBLIC_BASE_URL de desarrollo se respeta para todos", () => {
    expect(recoveryOrigin("dental", "http://localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("textos del bot según el sector", () => {
  const base = { name: "Clínica Sonrisa", botGreeting: "", botClosedMessage: "" };

  it("botName vacío → nombre del sector; si el dueño lo cambió, el suyo", () => {
    expect(botNameOf({ botName: "", vertical: "dental" })).toBe("Dana");
    expect(botNameOf({ botName: "  ", vertical: "dental" })).toBe("Dana");
    expect(botNameOf({ botName: "Marta", vertical: "dental" })).toBe("Marta");
  });

  it("saludo, aviso de IA y cerrado usan el asistente del sector", () => {
    const t = { ...base, botName: "", vertical: "dental" };
    expect(greetingFor(t, null)).toContain("Soy *Dana*");
    expect(greetingFor(t, null)).not.toContain("corte");
    expect(aiNoticeFor(t)).toContain("*Dana*");
    expect(closedMessageFor(t)).toContain("Soy Dana");
  });

  it("barbería sigue igual que antes", () => {
    const t = { ...base, name: "Klasse", botName: "", vertical: "barberia" };
    expect(greetingFor(t, null)).toContain("Soy *Ruby*");
    expect(greetingFor(t, null)).toContain("quiero un corte el viernes");
  });

  it("el informe semanal habla del asistente del negocio", async () => {
    const { formatWeekly } = await import("@/lib/weekly");
    const s = { from: "2026-12-14", to: "2026-12-20", chats: 3, rubyBookings: 2, recovered: 0, recoveredCents: 0, completed: 2, revenueCents: 8000, prevRevenueCents: 0, noShows: 0, newClients: 0, nextWeekBookings: 4 };
    expect(formatWeekly("Clínica Sonrisa", s, "Dana")).toContain("Dana atendió 3 conversaciones");
    expect(formatWeekly("Klasse", s)).toContain("Ruby atendió 3 conversaciones");
  });

  it("la petición de reseña lleva el emoji del sector", async () => {
    const { reviewMessage } = await import("@/lib/reviews");
    expect(reviewMessage("Ana", "Vet Luna", "https://g.page/x", "🐾")).toContain("🐾");
    expect(reviewMessage("Ana", "Vet Luna", "https://g.page/x", "🐾")).not.toContain("💈");
    expect(reviewMessage("Ana", "Klasse", "https://g.page/x")).toContain("💈");
  });

  it("el tono usa el emoji del sector", () => {
    expect(toneInstruction("cercano")).toContain("💈");
    expect(toneInstruction("cercano", "🦷")).toContain("🦷");
    expect(toneInstruction("cercano", "🦷")).not.toContain("💈");
  });
});
