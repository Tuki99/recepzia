import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { sendWaTemplate } from "@/lib/wa/send";
import { recoverGapForBooking } from "@/lib/waitlist";

let fetches: { url: string; body: Record<string, unknown> }[] = [];

beforeEach(async () => {
  fetches = [];
  vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    fetches.push({ url: String(url), body: JSON.parse(String(init?.body ?? "{}")) });
    return new Response("{}", { status: 200 });
  }));
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

describe("sendWaTemplate", () => {
  it("manda el payload de plantilla correcto y persiste el mensaje legible", async () => {
    const t = await prisma.tenant.create({ data: { slug: "tp-" + Math.random().toString(36).slice(2), name: "T", waAccessToken: "tok", waPhoneNumberId: "999", waDriver: "meta" } });
    await sendWaTemplate(t.id, "+34600850001", "oferta_hueco", ["Luis", "Corte", "Ana", "viernes 10:00", "T"], "texto legible de la oferta");
    const call = fetches.find((f) => f.url.includes("graph.facebook.com"));
    expect(call).toBeTruthy();
    const body = call!.body as { type: string; template: { name: string; language: { code: string }; components: { parameters: { text: string }[] }[] } };
    expect(body.type).toBe("template");
    expect(body.template.name).toBe("oferta_hueco");
    expect(body.template.language.code).toBe("es");
    expect(body.template.components[0].parameters.map((p) => p.text)).toEqual(["Luis", "Corte", "Ana", "viernes 10:00", "T"]);
    const msg = await prisma.waMessage.findFirst({ where: { tenantId: t.id, direction: "out" } });
    expect(msg?.kind).toBe("template");
    expect(msg?.body).toBe("texto legible de la oferta");
  });
});

describe("offerGap elige plantilla para clientes en frío", () => {
  it("candidato sin ventana 24h + plantilla configurada → envío type=template", async () => {
    const t = await prisma.tenant.create({ data: { slug: "tf-" + Math.random().toString(36).slice(2), name: "Frio Bar", waAccessToken: "tok", waPhoneNumberId: "999", waDriver: "meta", templates: JSON.stringify({ offer: "oferta_hueco" }) } });
    const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
    const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
    const frio = await prisma.client.create({ data: { tenantId: t.id, name: "Frio", phone: "+34600850002" } }); // sin mensajes in
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: frio.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting" } });
    const owner = await prisma.client.create({ data: { tenantId: t.id, name: "O", phone: "+34600850003" } });
    const SLOT = new Date("2030-07-15T09:00:00.000Z");
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId: barber.id, serviceId: corte.id, startAt: SLOT, endAt: new Date(SLOT.getTime() + 1800000), status: "cancelled" } });

    await recoverGapForBooking(t.id, cancelled.id);

    const metaCall = fetches.find((f) => f.url.includes("graph.facebook.com"));
    expect(metaCall).toBeTruthy();
    expect((metaCall!.body as { type: string }).type).toBe("template");
    const wl = await prisma.waitlist.findFirst({ where: { clientId: frio.id } });
    expect(wl?.status).toBe("offered");
  });
});
