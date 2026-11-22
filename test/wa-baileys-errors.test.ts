import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { sendViaBaileys } from "@/lib/wa/baileys";
import { dispatchSend } from "@/lib/wa/send";

// Inyecta una "conexión" Baileys falsa sin depender de @whiskeysockets/baileys
// real ni de un socket de verdad — mismo patrón que usa lib/wa/baileys.ts
// internamente (Map global cacheada en globalThis para sobrevivir HMR).
type FakeConns = Map<string, { sock: { sendMessage: ReturnType<typeof vi.fn> }; qr: null; status: string; startedAt: number }>;
function injectConn(tenantId: string, status: string, sendMessage: ReturnType<typeof vi.fn>) {
  const g = globalThis as unknown as { __rubyBaileys?: FakeConns };
  const conns: FakeConns = g.__rubyBaileys ?? (g.__rubyBaileys = new Map());
  conns.set(tenantId, { sock: { sendMessage }, qr: null, status, startedAt: Date.now() });
}
function clearConns() {
  const g = globalThis as unknown as { __rubyBaileys?: FakeConns };
  g.__rubyBaileys?.clear();
}

beforeEach(async () => {
  await prisma.tenant.deleteMany();
  clearConns();
});
afterEach(() => {
  clearConns();
  vi.restoreAllMocks();
});

describe("REGRESIÓN Gate D: sendViaBaileys propaga errores reales (mismo cambio D1 que sendViaMeta)", () => {
  it("sock.sendMessage rechaza -> sendViaBaileys LANZA (antes se tragaba con console.error)", async () => {
    const t = await prisma.tenant.create({ data: { slug: "bai-" + Math.random().toString(36).slice(2), name: "t", waDriver: "baileys" } });
    injectConn(t.id, "connected", vi.fn().mockRejectedValue(new Error("wa socket closed")));

    await expect(sendViaBaileys(t.id, "+34600900010", "hola")).rejects.toThrow(/wa socket closed/);
  });

  it("sock.sendMessage tiene éxito -> sendViaBaileys NO lanza (camino normal intacto)", async () => {
    const t = await prisma.tenant.create({ data: { slug: "bai-" + Math.random().toString(36).slice(2), name: "t", waDriver: "baileys" } });
    const sendMessage = vi.fn().mockResolvedValue(undefined);
    injectConn(t.id, "connected", sendMessage);

    await expect(sendViaBaileys(t.id, "+34600900011", "hola")).resolves.toBeUndefined();
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });

  it("no conectado -> sendViaBaileys NO lanza (no es un fallo, es 'no configurado', igual que sendViaMeta sin credenciales)", async () => {
    const t = await prisma.tenant.create({ data: { slug: "bai-" + Math.random().toString(36).slice(2), name: "t", waDriver: "baileys" } });
    // sin injectConn: no hay entrada para este tenant en el Map
    await expect(sendViaBaileys(t.id, "+34600900012", "hola")).resolves.toBeUndefined();
  });

  it("dispatchSend con waDriver:'baileys' propaga el mismo fallo real (cadena completa, no solo la función aislada)", async () => {
    const t = await prisma.tenant.create({ data: { slug: "bai-" + Math.random().toString(36).slice(2), name: "t", waDriver: "baileys" } });
    injectConn(t.id, "connected", vi.fn().mockRejectedValue(new Error("wa socket closed")));

    await expect(dispatchSend(t.id, "+34600900013", "hola")).rejects.toThrow(/wa socket closed/);
  });
});
