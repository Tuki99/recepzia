// Prueba de principio a fin del webhook de WhatsApp: mensajes con la misma
// forma y firma que manda Meta, contra la ruta real, y comprobando lo que
// Ruby guarda y lo que intenta enviar a la API de Meta.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";
import { POST } from "@/app/api/wa/webhook/route";

const SECRET = "app-secret-de-prueba";
const PNID = "PNID-e2e-1";
const FROM = "34600730001";
let tenantId = "";
let sent: { to: string; type: string; body: string }[] = [];

function signed(payload: unknown, secret = SECRET) {
  const raw = JSON.stringify(payload);
  const sig = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return new Request("http://localhost/api/wa/webhook", { method: "POST", body: raw, headers: { "content-type": "application/json", "x-hub-signature-256": sig } });
}
function envelope(value: Record<string, unknown>) {
  return { object: "whatsapp_business_account", entry: [{ id: "WABA", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "34976000000", phone_number_id: PNID }, ...value } }] }] };
}
const textMsg = (body: string, id = "wamid." + Math.random().toString(36).slice(2)) =>
  envelope({ contacts: [{ wa_id: FROM, profile: { name: "Cliente" } }], messages: [{ from: FROM, id, timestamp: "1700000000", type: "text", text: { body } }] });
const incoming = () => prisma.waMessage.findMany({ where: { tenantId, direction: "in" }, orderBy: { createdAt: "asc" } });

beforeEach(async () => {
  sent = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).startsWith("https://graph.facebook.com/") && init?.method === "POST") {
      const b = JSON.parse(String(init.body));
      sent.push({ to: b.to, type: b.type, body: b.text?.body ?? b.template?.name ?? "" });
    }
    return new Response(JSON.stringify({ messages: [{ id: "wamid.out" }] }), { status: 200 });
  }));
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
  await prisma.auditLog.deleteMany({ where: { action: { startsWith: "incident." } } });
  const t = await prisma.tenant.create({
    data: {
      slug: "e2e-" + Math.random().toString(36).slice(2), name: "Barbería E2E",
      waPhoneNumberId: PNID, waAppSecret: encryptSecret(SECRET), waAccessToken: encryptSecret("token-de-prueba"), waConnected: true,
    },
  });
  tenantId = t.id;
  const svc = await prisma.service.create({ data: { tenantId, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const b = await prisma.barber.create({ data: { tenantId, name: "Ana" } });
  await prisma.barberService.create({ data: { barberId: b.id, serviceId: svc.id } });
  for (let d = 0; d < 7; d++) await prisma.schedule.create({ data: { tenantId, barberId: b.id, weekday: d, startMin: 540, endMin: 1200 } });
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await prisma.auditLog.deleteMany({ where: { action: { startsWith: "incident." } } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "e2e-" } } });
});

describe("webhook de WhatsApp de principio a fin", () => {
  it("mensaje firmado: se guarda y Ruby contesta por la API de Meta al mismo número", async () => {
    const res = await POST(signed(textMsg("hola")));
    expect(res.status).toBe(200);
    expect((await incoming()).map((m) => m.body)).toEqual(["hola"]);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent[0].to).toBe(FROM);
    const out = await prisma.waMessage.count({ where: { tenantId, direction: "out" } });
    expect(out).toBeGreaterThan(0);
  });

  it("firma incorrecta: se ignora (nadie puede inyectar mensajes falsos)", async () => {
    await POST(signed(textMsg("quiero una cita"), "otro-secreto"));
    expect(await incoming()).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it("Meta reenvía el mismo mensaje: se procesa una sola vez", async () => {
    const p = textMsg("hola", "wamid.REPETIDO");
    await POST(signed(p));
    const replies = sent.length;
    await POST(signed(p));
    expect(await incoming()).toHaveLength(1);
    expect(sent.length).toBe(replies);
  });

  it("nota de voz sin transcripción configurada: Ruby pide que se lo escriban", async () => {
    await POST(signed(envelope({ messages: [{ from: FROM, id: "wamid.audio1", timestamp: "1700000000", type: "audio", audio: { id: "MEDIA-1", mime_type: "audio/ogg; codecs=opus", voice: true } }] })));
    expect((await incoming()).map((m) => m.body)).toEqual(["🎤 Nota de voz"]);
    expect(sent.some((s) => s.body.includes("no puedo escuchar audios"))).toBe(true);
  });

  it("botón «Confirmo» de una plantilla llega a Ruby como frase clara", async () => {
    await POST(signed(envelope({ messages: [{ from: FROM, id: "wamid.btn1", timestamp: "1700000000", type: "button", button: { text: "Confirmo", payload: "Confirmo" } }] })));
    expect((await incoming()).map((m) => m.body)).toEqual(["Sí, confirmo mi cita"]);
  });

  it("Meta avisa de un WhatsApp no entregado: queda como incidencia explicada", async () => {
    await POST(signed(envelope({ statuses: [{ id: "wamid.x", status: "failed", recipient_id: FROM, errors: [{ code: 131047, title: "Re-engagement message" }] }] })));
    const inc = await prisma.auditLog.findFirst({ where: { tenantId, action: "incident.wa_undelivered" } });
    expect(inc?.summary).toContain("24 h");
  });

  it("barbería pausada: no se procesa nada", async () => {
    await prisma.tenant.update({ where: { id: tenantId }, data: { status: "paused" } });
    await POST(signed(textMsg("hola")));
    expect(await incoming()).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });
});
