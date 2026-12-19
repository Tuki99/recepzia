// Demo por sector del número de la demo: enrutado con y sin «[slug]», slug
// desconocido, cambio de sector, aviso de IA, credenciales y facturación.
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll, vi } from "vitest";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { POST } from "@/app/api/wa/webhook/route";
import { VERTICALS } from "@/lib/vertical";
import {
  DEMO_SECTORS, parseDemoTag, stripDemoTag, clientTextFromDemoMessage, sectorFromReply, isSwitchRequest, isDemoSlug, demoSlugFor, demoSectorLabel,
} from "@/lib/demo";
import { DEMO_BUSINESSES } from "@/lib/demo-data";
import { ensureDemoTenants } from "@/lib/demo-setup";
import { waCredsFor } from "@/lib/demo-hub";
import { overageReport } from "@/lib/quota";
import { _clearSettingsCache } from "@/lib/settings";

/** El texto exacto de los botones de la web (contrato con la sesión de la web). */
const webText = (label: string, slug: string) => `Hola, quiero probar la demo para mi ${label} [${slug}]`;

describe("demo: funciones puras", () => {
  it("la lista de sectores es la de lib/vertical.ts (13 sectores + otro)", () => {
    expect([...DEMO_SECTORS].sort()).toEqual(Object.keys(VERTICALS).sort());
    expect(DEMO_SECTORS).toHaveLength(14);
  });

  it("el mensaje de la web de cada sector se reconoce como ese sector", () => {
    for (const s of DEMO_SECTORS) {
      expect(parseDemoTag(webText(demoSectorLabel(s), s))).toEqual({ kind: "known", sector: s });
    }
    expect(parseDemoTag(webText("clínica dental", "dental"))).toEqual({ kind: "known", sector: "dental" });
  });

  it("sin etiqueta → none; etiqueta que no existe → unknown", () => {
    expect(parseDemoTag("Hola, ¿tenéis hueco mañana por la tarde?")).toEqual({ kind: "none" });
    expect(parseDemoTag("Hola, quiero probar la demo para mi spa [spa]")).toEqual({ kind: "unknown", tag: "spa" });
    expect(parseDemoTag("[DENTAL]")).toEqual({ kind: "known", sector: "dental" });
  });

  it("la etiqueta se quita antes de pasársela a la recepcionista", () => {
    expect(stripDemoTag(webText("clínica dental", "dental"))).toBe("Hola, quiero probar la demo para mi clínica dental");
    expect(clientTextFromDemoMessage(webText("clínica dental", "dental"))).toBe("Hola");
    expect(clientTextFromDemoMessage("¿Tenéis hueco el lunes? [dental]")).toBe("¿Tenéis hueco el lunes?");
  });

  it("respuesta al menú: número o palabra", () => {
    expect(sectorFromReply("6")).toBe("dental");
    expect(sectorFromReply(" 10. ")).toBe("veterinaria");
    expect(sectorFromReply("14")).toBe("otro");
    expect(sectorFromReply("15")).toBeNull();
    expect(sectorFromReply("0")).toBeNull();
    expect(sectorFromReply("Soy dentista")).toBe("dental");
    expect(sectorFromReply("clínica veterinaria")).toBe("veterinaria");
    expect(sectorFromReply("Peluquería canina")).toBe("peluqueria_canina");
    expect(sectorFromReply("peluquería")).toBe("peluqueria");
    expect(sectorFromReply("un taller de coches")).toBe("taller");
    expect(sectorFromReply("uñas")).toBe("unas");
    expect(sectorFromReply("fisioterapia")).toBe("fisio");
    expect(sectorFromReply("podología")).toBe("podologia");
    expect(sectorFromReply("hola")).toBeNull();
  });

  it("cambiar de sector", () => {
    expect(isSwitchRequest("cambiar de sector")).toBe(true);
    expect(isSwitchRequest("Quiero CAMBIAR DE SECTOR, porfa")).toBe(true);
    expect(isSwitchRequest("otro sector")).toBe(true);
    expect(isSwitchRequest("quiero cambiar la cita")).toBe(false);
  });

  it("slugs de los negocios ficticios", () => {
    expect(demoSlugFor("peluqueria_canina")).toBe("demo-peluqueria_canina");
    expect(isDemoSlug("demo-dental")).toBe(true);
    expect(isDemoSlug("demo-spa")).toBe(false);
    expect(isDemoSlug("barberia-demo")).toBe(false);
  });

  it("datos de demo: inventados, con el nombre de asistente del sector", () => {
    const dental = DEMO_BUSINESSES.find((b) => b.sector === "dental")!;
    expect(dental.botName).toBe("Dana");
    expect(DEMO_BUSINESSES.find((b) => b.sector === "veterinaria")!.botName).toBe("Luna");
    for (const b of DEMO_BUSINESSES) {
      expect(b.name).toMatch(/\(demo\)$/);
      expect(b.services.length).toBeGreaterThan(0);
      expect(b.staff.length).toBe(2);
    }
  });
});

// ---------- De principio a fin, contra el webhook real ----------
const SECRET = "secreto-demo";
const PNID = "PNID-demo-hub";
const FROM = "34600990001";
const HUB_SLUG = "zz-demo-hub";
let hubId = "";
let sent: { url: string; to: string; body: string }[] = [];

function signed(payload: unknown) {
  const raw = JSON.stringify(payload);
  const sig = "sha256=" + crypto.createHmac("sha256", SECRET).update(raw).digest("hex");
  return new Request("http://localhost/api/wa/webhook", { method: "POST", body: raw, headers: { "content-type": "application/json", "x-hub-signature-256": sig } });
}
const textMsg = (body: string, id = "wamid." + Math.random().toString(36).slice(2), from = FROM) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "WABA", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: PNID }, messages: [{ from, id, timestamp: "1700000000", type: "text", text: { body } }] } }] }],
});
const send = (body: string, id?: string) => POST(signed(textMsg(body, id)));
const sectorMsgs = async (sector: string, direction: "in" | "out") => {
  const t = await prisma.tenant.findUnique({ where: { slug: "demo-" + sector } });
  return (await prisma.waMessage.findMany({ where: { tenantId: t!.id, direction }, orderBy: { createdAt: "asc" } })).map((m) => m.body);
};
const sentBodies = () => sent.map((s) => s.body);

beforeAll(async () => {
  await prisma.tenant.deleteMany({ where: { OR: [{ slug: { startsWith: "demo-" } }, { slug: HUB_SLUG }] } });
  const rows = await ensureDemoTenants({ apply: true });
  expect(rows.filter((r) => r.action === "creado")).toHaveLength(14);
  const hub = await prisma.tenant.create({
    data: { slug: HUB_SLUG, name: "Recepzia demo", waPhoneNumberId: PNID, waAppSecret: encryptSecret(SECRET), waAccessToken: encryptSecret("token-hub"), waConnected: true },
  });
  hubId = hub.id;
});

afterAll(async () => {
  await prisma.tenant.deleteMany({ where: { OR: [{ slug: { startsWith: "demo-" } }, { slug: HUB_SLUG }] } });
  delete process.env.RECEPZIA_DEMO_HUB;
});

beforeEach(async () => {
  process.env.RECEPZIA_DEMO_HUB = HUB_SLUG;
  _clearSettingsCache();
  sent = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).startsWith("https://graph.facebook.com/") && init?.method === "POST") {
      const b = JSON.parse(String(init.body));
      sent.push({ url: String(url), to: b.to, body: b.text?.body ?? "" });
    }
    return new Response(JSON.stringify({ messages: [{ id: "wamid.out" }] }), { status: 200 });
  }));
  // Cada test empieza con el cliente sin historial en el hub ni en los sectores.
  await prisma.waConversation.deleteMany({ where: { phone: { contains: FROM.slice(2) } } });
  await prisma.client.deleteMany({ where: { phone: { contains: FROM.slice(2) } } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("demo por sector, webhook de principio a fin", () => {
  it("ensureDemoTenants no toca lo que ya existe (segunda pasada: todo «existe»)", async () => {
    const rows = await ensureDemoTenants({ apply: true });
    expect(rows.every((r) => r.action === "existe")).toBe(true);
    const dental = await prisma.tenant.findUnique({ where: { slug: "demo-dental" }, include: { services: true, barbers: true } });
    expect(dental!.botName).toBe("Dana");
    expect(dental!.vertical).toBe("dental");
    expect(dental!.reminderHours).toBe("[]");
    expect(dental!.waitlistEnabled).toBe(false);
    expect(dental!.botPersona).toContain("INVENTADO");
    expect(dental!.waPhoneNumberId).toBeNull();
    expect(dental!.services.length).toBeGreaterThan(0);
    expect(dental!.barbers).toHaveLength(2);
  });

  it("sin sector: pregunta el sector y, al elegir, la recepcionista recibe el primer mensaje", async () => {
    await send("Hola, ¿tenéis hueco mañana por la tarde?");
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(FROM);
    expect(sent[0].url).toContain(PNID);
    expect(sent[0].body).toContain("¿Para qué tipo de negocio");
    expect(sent[0].body).toContain("6. 🦷 Clínica dental (Dana)");
    expect(sent[0].body).toContain("14.");
    expect(await sectorMsgs("dental", "in")).toEqual([]);

    sent = [];
    await send("6");
    expect(await sectorMsgs("dental", "in")).toEqual(["Hola, ¿tenéis hueco mañana por la tarde?"]);
    expect((await sectorMsgs("dental", "out")).length).toBeGreaterThan(0);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.every((s) => s.to === FROM && s.url.includes(PNID))).toBe(true); // sale por el 632
    expect(sentBodies().join("\n")).not.toContain("¿Para qué tipo de negocio");

    // Lo siguiente ya va directo a Dana, sin menú.
    sent = [];
    await send("hola");
    expect(await sectorMsgs("dental", "in")).toEqual(["Hola, ¿tenéis hueco mañana por la tarde?", "hola"]);
    expect(sentBodies().join("\n")).toContain("Dana");
  });

  it("respuesta al menú que no se entiende: lo vuelve a pedir", async () => {
    await send("Hola, ¿tenéis hueco mañana por la tarde?");
    sent = [];
    await send("pues no sé");
    expect(sentBodies().join("\n")).toContain("No te he entendido");
    await send("veterinario");
    expect(await sectorMsgs("veterinaria", "in")).toEqual(["Hola, ¿tenéis hueco mañana por la tarde?"]);
  });

  it("con [dental]: entra directo con Dana, sin preguntar, y sin la etiqueta", async () => {
    await send(webText("clínica dental", "dental"));
    const all = sentBodies().join("\n");
    expect(all).not.toContain("¿Para qué tipo de negocio");
    expect(all).toContain("Dana");
    expect(all).toContain("Clínica Dental Sonrisa (demo)");
    // El texto del botón habla con Recepzia: a Dana le llega un «Hola» y se presenta.
    expect(await sectorMsgs("dental", "in")).toEqual(["Hola"]);
    expect(await sectorMsgs("barberia", "in")).toEqual([]);
    expect(all).toContain("como si fueras un paciente");
  });

  it("con un slug desconocido: pregunta el sector y después pasa el mensaje sin la etiqueta", async () => {
    await send("Hola, quiero probar la demo para mi spa [spa]");
    expect(sentBodies().join("\n")).toContain("No reconozco el sector");
    await send("1");
    expect(await sectorMsgs("barberia", "in")).toEqual(["Hola"]);
    expect(sentBodies().join("\n")).toContain("Ruby");
  });

  it("cambio de sector a mitad de conversación", async () => {
    await send(webText("clínica dental", "dental"));
    sent = [];
    await send("cambiar de sector");
    expect(sentBodies().join("\n")).toContain("cambiamos de sector");
    expect(await sectorMsgs("dental", "in")).toEqual(["Hola"]); // «cambiar de sector» no le llega a Dana
    sent = [];
    await send("veterinaria");
    expect(sentBodies().join("\n")).toContain("Luna");
    expect(await sectorMsgs("veterinaria", "in")).toEqual(["Hola"]);
    // Y otro botón de la web cambia directamente.
    sent = [];
    await send(webText("taller mecánico", "taller"));
    expect(sentBodies().join("\n")).toContain("Toni");
  });

  it("reintento de Meta del mismo mensaje: se procesa una vez", async () => {
    await send(webText("clínica dental", "dental"), "wamid.DEMO-REPE");
    const n = sent.length;
    await send(webText("clínica dental", "dental"), "wamid.DEMO-REPE");
    expect(sent.length).toBe(n);
    expect(await sectorMsgs("dental", "in")).toHaveLength(1);
  });

  it("aviso de IA: el de la demo una sola vez, y no el del negocio ficticio", async () => {
    const prev = process.env.BOT_AI_NOTICE;
    process.env.BOT_AI_NOTICE = "on";
    try {
      await send(webText("clínica dental", "dental"));
      expect(sent[0].body).toContain("demo* de Recepzia");
      const all = sentBodies().join("\n");
      expect(all).not.toContain("Te atiende *Dana*");
      sent = [];
      await send("cambiar de sector");
      await send("2");
      expect(sentBodies().join("\n")).not.toContain("ℹ️");
    } finally {
      process.env.BOT_AI_NOTICE = prev;
    }
  });

  it("sin hub configurado, el número funciona como un negocio normal", async () => {
    delete process.env.RECEPZIA_DEMO_HUB;
    _clearSettingsCache();
    await send("Hola, ¿tenéis hueco mañana por la tarde?");
    expect(sentBodies().join("\n")).not.toContain("¿Para qué tipo de negocio");
    const hubIn = await prisma.waMessage.count({ where: { tenantId: hubId, direction: "in", body: "Hola, ¿tenéis hueco mañana por la tarde?" } });
    expect(hubIn).toBeGreaterThan(0);
  });
});

describe("demo por sector: credenciales y facturación", () => {
  it("los negocios ficticios envían con el número de la demo; los demás, solo con el suyo", async () => {
    const dental = await prisma.tenant.findUnique({ where: { slug: "demo-dental" } });
    expect((await waCredsFor(dental!.id)).waPhoneNumberId).toBe(PNID);
    const other = await prisma.tenant.create({ data: { slug: "zz-sin-numero", name: "Sin número" } });
    try {
      expect((await waCredsFor(other.id)).waPhoneNumberId).toBeNull();
    } finally {
      await prisma.tenant.delete({ where: { id: other.id } });
    }
  });

  it("los negocios ficticios no salen en el informe de consumo", async () => {
    const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
    const r = await overageReport(month);
    expect(r.rows.some((x) => isDemoSlug(x.slug))).toBe(false);
  });
});
