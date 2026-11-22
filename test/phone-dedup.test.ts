import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { handleIncomingMessage } from "@/lib/bot/engine";

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.waConversation.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

describe("Dedup de cliente entre canales (panel con espacios vs WhatsApp E.164)", () => {
  it("el mismo cliente creado en el panel con formato distinto es reconocido por el bot", async () => {
    const t = await prisma.tenant.create({ data: { slug: "dedup-" + Math.random().toString(36).slice(2), name: "t" } });
    // Alta desde el panel: teléfono con espacios, tal como lo teclea el staff.
    const panelPhone = normalizePhone("600 11 12 22");
    const client = await prisma.client.create({ data: { tenantId: t.id, name: "Cliente Panel", phone: panelPhone } });

    // El mismo cliente escribe por WhatsApp con formato E.164 puro (sin espacios).
    await handleIncomingMessage(t.id, "+34600111222", "hola");

    const clients = await prisma.client.findMany({ where: { tenantId: t.id } });
    expect(clients).toHaveLength(1); // NO se duplicó
    expect(clients[0].id).toBe(client.id);
  });
});
