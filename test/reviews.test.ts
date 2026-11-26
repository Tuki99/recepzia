import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { runReviewRequests, cleanReviewUrl, REVIEW_COOLDOWN_DAYS } from "@/lib/reviews";

const NOW = new Date("2026-11-22T18:00:00Z");
const URL_OK = "https://g.page/r/barberia-prueba/review";
const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60000);

async function setup(opts: { enabled?: boolean; url?: string } = {}) {
  const t = await prisma.tenant.create({
    data: { slug: "rv-" + Math.random().toString(36).slice(2), name: "Barbería Reseñas", reviewEnabled: opts.enabled ?? true, reviewUrl: opts.url ?? URL_OK },
  });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const svc = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const client = await prisma.client.create({ data: { tenantId: t.id, name: "Luis Pérez", phone: "+34600710001" } });
  const book = (endedMinsAgo: number, status = "completed", clientId = client.id) =>
    prisma.booking.create({ data: { tenantId: t.id, clientId, barberId: barber.id, serviceId: svc.id, startAt: minsAgo(endedMinsAgo + 30), endAt: minsAgo(endedMinsAgo), status, priceCents: 1500 } });
  return { t: await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } }), client, book };
}
const outs = (tenantId: string) => prisma.waMessage.findMany({ where: { tenantId, direction: "out" } });

beforeEach(async () => {
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "rv-" } } });
});

describe("petición de reseña en Google", () => {
  it("cita completada hace 2 h: pide la reseña una vez, con el enlace", async () => {
    const { t, client, book } = await setup();
    const b = await book(120);
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(1);
    const msgs = await outs(t.id);
    expect(msgs).toHaveLength(1);
    expect(msgs[0].body).toContain("¡Gracias por venir, Luis!");
    expect(msgs[0].body).toContain(URL_OK);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).reviewRequested).toBe(true);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: client.id } })).lastReviewAskAt).toEqual(NOW);
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(0);
  });

  it("respeta el margen tras la cita y no escribe por citas antiguas", async () => {
    const { t, book } = await setup();
    await book(30); // demasiado pronto
    await book(60 * 72); // hace 3 días
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(0);
  });

  it("solo citas completadas", async () => {
    const { t, book } = await setup();
    await book(120, "no_show");
    await book(120, "cancelled");
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(0);
  });

  it("a un cliente se le pide la reseña una sola vez, aunque pase mucho tiempo", async () => {
    const { t, client, book } = await setup();
    await prisma.client.update({ where: { id: client.id }, data: { lastReviewAskAt: new Date(NOW.getTime() - 10 * 86400000) } });
    await book(120);
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(0);
    await prisma.client.update({ where: { id: client.id }, data: { lastReviewAskAt: new Date(NOW.getTime() - (REVIEW_COOLDOWN_DAYS + 1) * 86400000) } });
    await book(110);
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(0);
  });

  it("dos citas del mismo cliente el mismo día: un solo mensaje", async () => {
    const { t, book } = await setup();
    await book(300);
    await book(120);
    expect(await runReviewRequests(tenantDb(t.id), t, NOW)).toBe(1);
  });

  it("desactivado o sin enlace: no hace nada", async () => {
    const a = await setup({ enabled: false });
    await a.book(120);
    expect(await runReviewRequests(tenantDb(a.t.id), a.t, NOW)).toBe(0);
    const b = await setup({ url: "" });
    await b.book(120);
    expect(await runReviewRequests(tenantDb(b.t.id), b.t, NOW)).toBe(0);
  });

  it("solo admite enlaces https", () => {
    expect(cleanReviewUrl("")).toBe("");
    expect(cleanReviewUrl("http://g.page/x")).toBeNull();
    expect(cleanReviewUrl("g.page/x")).toBeNull();
    expect(cleanReviewUrl(" https://g.page/r/abc/review ")).toBe("https://g.page/r/abc/review");
  });
});
