import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { dispatchSend } from "@/lib/wa/send";

async function mkTenant(status: string) {
  return prisma.tenant.create({
    data: {
      slug: "t-" + Math.random().toString(36).slice(2),
      name: "t",
      status,
      waDriver: "meta",
      waAccessToken: "fake-token",
      waPhoneNumberId: "123456",
    },
  });
}

beforeEach(async () => {
  await prisma.tenant.deleteMany();
});

describe("kill-switch por-tenant: dispatchSend no transmite si el tenant está pausado/de baja", () => {
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchSpy = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tenant paused -> NO llama a graph.facebook.com", async () => {
    const t = await mkTenant("paused");
    await dispatchSend(t.id, "+34600000000", "hola");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("tenant churned -> NO llama a graph.facebook.com", async () => {
    const t = await mkTenant("churned");
    await dispatchSend(t.id, "+34600000000", "hola");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("tenant active -> SÍ intenta enviar (el gate no bloquea el caso normal)", async () => {
    const t = await mkTenant("active");
    await dispatchSend(t.id, "+34600000000", "hola");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain("graph.facebook.com");
  });

  it("tenant trial -> SÍ intenta enviar (trial no es un estado de corte)", async () => {
    const t = await mkTenant("trial");
    await dispatchSend(t.id, "+34600000000", "hola");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
