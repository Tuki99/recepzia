// El 632 pasa al negocio «Recepzia» (hub de la demo por sector).
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { adoptRecepziaNumber, RECEPZIA_HUB_SLUG } from "@/lib/demo-adopt";
import { getSetting, _clearSettingsCache } from "@/lib/settings";
import { POST } from "@/app/api/wa/webhook/route";

const SECRET = "secreto-632";
const PNID = "PNID-632";
let srcId = "";

async function clean() {
  await prisma.tenant.deleteMany({ where: { slug: { in: [RECEPZIA_HUB_SLUG, "zz-wolf-prueba", "zz-otro"] } } });
  await prisma.systemSetting.deleteMany({ where: { key: "demo.hubTenant" } });
  _clearSettingsCache();
}

beforeEach(async () => {
  await clean();
  delete process.env.RECEPZIA_DEMO_HUB;
  const t = await prisma.tenant.create({
    data: {
      slug: "zz-wolf-prueba", name: "Wolf (prueba)", waPhoneNumberId: PNID, waDisplayPhone: "+34 632 27 52 02",
      waAccessToken: encryptSecret("token-632"), waAppSecret: encryptSecret(SECRET), waVerifyToken: "verify-632", waConnected: true,
    },
  });
  srcId = t.id;
  await prisma.tenant.create({ data: { slug: "zz-otro", name: "Otro", waPhoneNumberId: "PNID-otro", waDisplayPhone: "+34 600 000 000" } });
});
afterEach(async () => { vi.unstubAllGlobals(); await clean(); });

describe("el 632 pasa a ser el número de Recepzia", () => {
  it("sin --aplicar solo dice de dónde lo cogería", async () => {
    const r = await adoptRecepziaNumber({ apply: false });
    expect(r).toMatchObject({ ok: true, from: { slug: "zz-wolf-prueba" }, applied: false, hubExists: false });
    expect(await prisma.tenant.findUnique({ where: { slug: RECEPZIA_HUB_SLUG } })).toBeNull();
    expect((await prisma.tenant.findUnique({ where: { id: srcId } }))!.waPhoneNumberId).toBe(PNID);
  });

  it("con --aplicar crea «Recepzia», le mueve el número y enciende la demo", async () => {
    const before = await prisma.tenant.findUnique({ where: { id: srcId } });
    const r = await adoptRecepziaNumber({ apply: true });
    expect(r.applied).toBe(true);
    const hub = await prisma.tenant.findUnique({ where: { slug: RECEPZIA_HUB_SLUG } });
    expect(hub).toMatchObject({ name: "Recepzia", waPhoneNumberId: PNID, waAccessToken: before!.waAccessToken, waAppSecret: before!.waAppSecret, waVerifyToken: "verify-632", waConnected: true });
    const src = await prisma.tenant.findUnique({ where: { id: srcId } });
    expect(src).toMatchObject({ waPhoneNumberId: null, waAccessToken: "", waAppSecret: "", waConnected: false });
    _clearSettingsCache();
    expect(await getSetting("demo.hubTenant")).toBe(RECEPZIA_HUB_SLUG);
    // El otro negocio con número no se toca.
    expect((await prisma.tenant.findUnique({ where: { slug: "zz-otro" } }))!.waPhoneNumberId).toBe("PNID-otro");
    // Repetir no cambia nada.
    const again = await adoptRecepziaNumber({ apply: true });
    expect(again.applied).toBe(false);
  });

  it("después, un mensaje al 632 lo recibe el hub y pregunta el sector", async () => {
    await adoptRecepziaNumber({ apply: true });
    _clearSettingsCache();
    const sent: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => {
      sent.push(JSON.parse(String(init?.body ?? "{}")).text?.body ?? "");
      return new Response(JSON.stringify({ messages: [{ id: "x" }] }), { status: 200 });
    }));
    const raw = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: PNID }, messages: [{ from: "34600770001", id: "wamid.adopt1", type: "text", text: { body: "Hola" } }] } }] }] });
    const sig = "sha256=" + crypto.createHmac("sha256", SECRET).update(raw).digest("hex");
    await POST(new Request("http://localhost/api/wa/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": sig } }));
    expect(sent.join("\n")).toContain("¿Para qué tipo de negocio");
    const hub = await prisma.tenant.findUnique({ where: { slug: RECEPZIA_HUB_SLUG } });
    expect(await prisma.waMessage.count({ where: { tenantId: hub!.id, direction: "in" } })).toBe(1);
    expect(await prisma.waMessage.count({ where: { tenantId: srcId } })).toBe(0);
  });

  it("si no encuentra el número, no hace nada y pide --desde", async () => {
    await prisma.tenant.update({ where: { id: srcId }, data: { waDisplayPhone: "" } });
    const r = await adoptRecepziaNumber({ apply: true });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("--desde");
    const ok = await adoptRecepziaNumber({ apply: true, fromSlug: "zz-wolf-prueba" });
    expect(ok.applied).toBe(true);
  });
});
