import { describe, it, expect, beforeEach, vi } from "vitest";

const engine = vi.hoisted(() => ({ handleIncomingMessage: vi.fn(async () => ({ replies: ["respuesta del bot"] })) }));
vi.mock("@/lib/bot/engine", () => engine);

import { prisma } from "@/lib/db";
import { getOrCreateConversation } from "@/lib/wa/send";
import { handleIncomingMedia } from "@/lib/bot/media";
import { extractIncomingMedia, extractIncomingText } from "@/lib/wa/parseIncoming";

const PHONE_RAW = "34600123456";
const PHONE = "+34600123456";

async function mkTenant() {
  return prisma.tenant.create({ data: { slug: "md-" + Math.random().toString(36).slice(2), name: "Barbería Audio" } });
}
async function messages(tenantId: string) {
  return prisma.waMessage.findMany({ where: { tenantId }, orderBy: { createdAt: "asc" } });
}

beforeEach(async () => {
  vi.clearAllMocks();
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "md-" } } });
});

describe("lectura de multimedia de Meta", () => {
  it("una nota de voz no es texto, pero sí multimedia", () => {
    const m = { from: PHONE_RAW, type: "audio", audio: { id: "MEDIA1", mime_type: "audio/ogg; codecs=opus", voice: true } };
    expect(extractIncomingText(m)).toBeNull();
    expect(extractIncomingMedia(m)).toEqual({ kind: "audio", id: "MEDIA1", mime: "audio/ogg; codecs=opus", caption: "" });
  });
  it("foto con pie de texto", () => {
    const m = { from: PHONE_RAW, type: "image", image: { id: "IMG1", mime_type: "image/jpeg", caption: " ¿Me hacéis este degradado? " } };
    expect(extractIncomingMedia(m)?.caption).toBe("¿Me hacéis este degradado?");
  });
  it("stickers, reacciones y multimedia sin id se ignoran", () => {
    expect(extractIncomingMedia({ from: PHONE_RAW, type: "sticker" })).toBeNull();
    expect(extractIncomingMedia({ from: PHONE_RAW, type: "reaction" })).toBeNull();
    expect(extractIncomingMedia({ from: PHONE_RAW, type: "audio", audio: {} })).toBeNull();
  });
});

describe("respuesta a notas de voz y fotos", () => {
  const audio = { kind: "audio" as const, id: "MEDIA1", mime: "audio/ogg", caption: "" };

  it("nota de voz transcrita: sigue el camino del texto con el prefijo 🎤", async () => {
    const t = await mkTenant();
    const r = await handleIncomingMedia(t.id, PHONE_RAW, audio, { waMessageId: "wamid.1", transcribe: async () => "quiero cita mañana por la tarde" });
    expect(r.transcript).toBe("quiero cita mañana por la tarde");
    expect(engine.handleIncomingMessage).toHaveBeenCalledWith(t.id, PHONE_RAW, "🎤 quiero cita mañana por la tarde", { waMessageId: "wamid.1" });
  });

  it("sin transcripción: registra la nota de voz y pide que se lo escriban", async () => {
    const t = await mkTenant();
    const r = await handleIncomingMedia(t.id, PHONE_RAW, audio, { transcribe: async () => null });
    expect(engine.handleIncomingMessage).not.toHaveBeenCalled();
    expect(r.replies[0]).toMatch(/no puedo escuchar audios/);
    const msgs = await messages(t.id);
    expect(msgs.map((m) => [m.direction, m.body.slice(0, 14)])).toEqual([["in", "🎤 Nota de voz"], ["out", "Perdona, ahora"]]);
    const conv = await prisma.waConversation.findFirst({ where: { tenantId: t.id } });
    expect(conv?.phone).toBe(PHONE);
  });

  it("si la transcripción falla, también responde pidiendo texto", async () => {
    const t = await mkTenant();
    const r = await handleIncomingMedia(t.id, PHONE_RAW, audio, { transcribe: async () => { throw new Error("API caída"); } });
    expect(r.replies).toHaveLength(1);
  });

  it("varias fotos seguidas: una sola respuesta automática", async () => {
    const t = await mkTenant();
    const img = { kind: "image" as const, id: "IMG", mime: "image/jpeg", caption: "" };
    await handleIncomingMedia(t.id, PHONE_RAW, img, { waMessageId: "a" });
    await handleIncomingMedia(t.id, PHONE_RAW, img, { waMessageId: "b" });
    await handleIncomingMedia(t.id, PHONE_RAW, img, { waMessageId: "c" });
    const msgs = await messages(t.id);
    expect(msgs.filter((m) => m.direction === "in")).toHaveLength(3);
    expect(msgs.filter((m) => m.direction === "out")).toHaveLength(1);
  });

  it("foto con pie: el texto del pie llega al bot", async () => {
    const t = await mkTenant();
    await handleIncomingMedia(t.id, PHONE_RAW, { kind: "image", id: "IMG", mime: "image/jpeg", caption: "¿Hacéis este corte?" });
    expect(engine.handleIncomingMessage).toHaveBeenCalledWith(t.id, PHONE_RAW, "📷 Foto: ¿Hacéis este corte?", { waMessageId: undefined });
  });

  it("chat con el bot pausado por el dueño: se registra pero no responde", async () => {
    const t = await mkTenant();
    const conv = await getOrCreateConversation(t.id, PHONE);
    await prisma.waConversation.update({ where: { id: conv.id }, data: { botPaused: true } });
    const r = await handleIncomingMedia(t.id, PHONE_RAW, audio, { transcribe: async () => null });
    expect(r.replies).toEqual([]);
    const msgs = await messages(t.id);
    expect(msgs.map((m) => m.direction)).toEqual(["in"]);
  });

  it("reintento de Meta del mismo mensaje: no responde dos veces", async () => {
    const t = await mkTenant();
    const img = { kind: "document" as const, id: "DOC", mime: "application/pdf", caption: "" };
    await handleIncomingMedia(t.id, PHONE_RAW, img, { waMessageId: "same" });
    const again = await handleIncomingMedia(t.id, PHONE_RAW, img, { waMessageId: "same" });
    expect(again.replies).toEqual([]);
    expect((await messages(t.id)).length).toBe(2);
  });
});
