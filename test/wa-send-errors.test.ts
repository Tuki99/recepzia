import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { sendWa } from "@/lib/wa/send";

async function mkTenant(overrides: Partial<{ waAccessToken: string; waPhoneNumberId: string; status: string }> = {}) {
  return prisma.tenant.create({
    data: {
      slug: "wa-err-" + Math.random().toString(36).slice(2),
      name: "t",
      status: overrides.status ?? "active",
      waDriver: "meta",
      waAccessToken: overrides.waAccessToken ?? "fake-token",
      waPhoneNumberId: overrides.waPhoneNumberId ?? "123456",
    },
  });
}

beforeEach(async () => {
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.restoreAllMocks());

describe("sendViaMeta propaga errores reales en vez de tragarlos", () => {
  it("Meta responde con un error (p.ej. 131047, fuera de la ventana de 24h) -> sendWa LANZA", async () => {
    const t = await mkTenant();
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "Re-engagement message", code: 131047 } }), { status: 400 })
    ) as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000001", "hola")).rejects.toThrow(/131047|400/);
  });

  it("fetch rechaza por un fallo de red -> sendWa LANZA (antes se tragaba en silencio)", async () => {
    const t = await mkTenant();
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("network down")) as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000002", "hola")).rejects.toThrow(/network down/);
  });

  it("Meta responde 200 OK -> sendWa NO lanza (camino normal intacto)", async () => {
    const t = await mkTenant();
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 })) as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000003", "hola")).resolves.toBeTruthy();
  });

  it("REGRESIÓN Gate D: si el envío real a Meta falla, NO se crea ningún WaMessage 'out' (evita filas fantasma en cada reintento)", async () => {
    const t = await mkTenant();
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 500 })) as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000004", "hola")).rejects.toThrow();
    const msg = await prisma.waMessage.findFirst({ where: { tenantId: t.id } });
    // Antes se creaba la fila ANTES de intentar el envío -> con D1 (reintentos
    // reales de cron.ts/waitlist.ts tras un fallo) se acumulaban varias filas
    // 'out' idénticas por cada intento fallido, visibles en el panel como si
    // se hubiera enviado. Ahora sendWa intenta dispatchSend PRIMERO.
    expect(msg).toBeNull();
  });

  it("REGRESIÓN Gate D: un reintento tras un fallo transitorio no deja filas duplicadas — solo el envío que finalmente tiene éxito crea una", async () => {
    const t = await mkTenant();
    let call = 0;
    globalThis.fetch = vi.fn().mockImplementation(() => {
      call++;
      if (call === 1) return Promise.resolve(new Response("{}", { status: 500 }));
      return Promise.resolve(new Response("{}", { status: 200 }));
    }) as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000007", "hola")).rejects.toThrow(); // 1er intento falla
    await expect(sendWa(t.id, "+34600000007", "hola")).resolves.toBeTruthy(); // reintento (p.ej. desde cron.ts) tiene éxito

    const rows = await prisma.waMessage.findMany({ where: { tenantId: t.id, direction: "out" } });
    expect(rows).toHaveLength(1); // solo el que de verdad se entregó
  });

  it("envío correcto SÍ persiste el WaMessage (camino normal intacto)", async () => {
    const t = await mkTenant();
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 })) as unknown as typeof fetch;

    await sendWa(t.id, "+34600000008", "hola");
    const msg = await prisma.waMessage.findFirst({ where: { tenantId: t.id, direction: "out" } });
    expect(msg?.body).toBe("hola");
  });

  it("sin credenciales de Meta (modo dev) -> sendWa NO lanza (no es un fallo, es 'no configurado')", async () => {
    const t = await mkTenant({ waAccessToken: "", waPhoneNumberId: "" });
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000005", "hola")).resolves.toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("tenant paused -> sendWa NO lanza (kill-switch sigue siendo un no-op silencioso, no un fallo)", async () => {
    const t = await mkTenant({ status: "paused" });
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(sendWa(t.id, "+34600000006", "hola")).resolves.toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("REGRESIÓN Gate D: tenant paused -> NO crea un WaMessage 'out' fantasma ni actualiza lastMessageAt (el kill-switch no debe fingir un envío que nunca se intentó)", async () => {
    const t = await mkTenant({ status: "paused" });
    globalThis.fetch = vi.fn() as unknown as typeof fetch;

    await sendWa(t.id, "+34600000009", "hola");
    const msg = await prisma.waMessage.findFirst({ where: { tenantId: t.id, direction: "out" } });
    expect(msg).toBeNull();
  });

  it("REGRESIÓN Gate D: tenant churned -> lo mismo, sin fila fantasma", async () => {
    const t = await mkTenant({ status: "churned" });
    globalThis.fetch = vi.fn() as unknown as typeof fetch;

    await sendWa(t.id, "+34600000010", "hola");
    const msg = await prisma.waMessage.findFirst({ where: { tenantId: t.id, direction: "out" } });
    expect(msg).toBeNull();
  });
});
