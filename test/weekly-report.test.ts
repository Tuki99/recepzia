import { describe, it, expect, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { getOrCreateConversation } from "@/lib/wa/send";
import { weeklyStats, formatWeekly, runWeeklyReport, type WeeklyChannels } from "@/lib/weekly";

// Lunes 23-nov-2026 a las 10:00 en Madrid (09:00 UTC). Semana anterior: 16–22 nov.
const MONDAY_10 = new Date("2026-11-23T09:00:00Z");
const MONDAY_08 = new Date("2026-11-23T07:00:00Z");
const SUNDAY_12 = new Date("2026-11-22T11:00:00Z");
const at = (iso: string) => new Date(iso);

async function setup(opts: { weekly?: boolean; owner?: boolean; digestPhone?: string } = {}) {
  const t = await prisma.tenant.create({
    data: { slug: "wk-" + Math.random().toString(36).slice(2), name: "Barbería Lunes", timezone: "Europe/Madrid", weeklyReportEnabled: opts.weekly ?? true, digestPhone: opts.digestPhone ?? "" },
  });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const svc = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  const c1 = await prisma.client.create({ data: { tenantId: t.id, name: "Luis", phone: "+34600700001", createdAt: at("2026-11-18T10:00:00Z") } });
  const c2 = await prisma.client.create({ data: { tenantId: t.id, name: "Eva", phone: "+34600700002", createdAt: at("2026-10-01T10:00:00Z") } });
  const book = (clientId: string, start: string, extra: Record<string, unknown> = {}) =>
    prisma.booking.create({ data: { tenantId: t.id, clientId, barberId: barber.id, serviceId: svc.id, startAt: at(start), endAt: new Date(at(start).getTime() + 30 * 60000), priceCents: 1500, status: "completed", createdAt: at("2026-11-10T10:00:00Z"), ...extra } });
  // Semana 16–22: dos completadas (una reservada por Ruby esa semana), una recuperada, un no-show
  await book(c1.id, "2026-11-17T10:00:00Z", { source: "whatsapp", createdAt: at("2026-11-16T20:00:00Z") });
  await book(c2.id, "2026-11-19T16:00:00Z", { fromWaitlist: true });
  await book(c2.id, "2026-11-21T09:00:00Z", { status: "no_show" });
  // Semana anterior (9–15): una completada → comparación
  await book(c2.id, "2026-11-12T10:00:00Z");
  // Esta semana: una confirmada
  await book(c1.id, "2026-11-25T10:00:00Z", { status: "confirmed" });
  // Dos conversaciones con mensajes de clientes en la semana
  for (const [phone, when] of [["+34600700001", "2026-11-16T19:00:00Z"], ["+34600700002", "2026-11-20T12:00:00Z"]]) {
    const conv = await getOrCreateConversation(t.id, phone);
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola", createdAt: at(when) } });
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "¿hay hueco?", createdAt: at(when) } });
  }
  if (opts.owner ?? true) {
    await prisma.user.create({ data: { tenantId: t.id, email: `dueno-${t.slug}@ejemplo.es`, passwordHash: "x", name: "Dueño", role: "owner" } });
  }
  return prisma.tenant.findUniqueOrThrow({ where: { id: t.id } });
}

function fakeChannels() {
  const sent: string[] = [];
  const ch: WeeklyChannels = {
    telegram: vi.fn(async () => { sent.push("telegram"); return true; }),
    email: vi.fn(async (to: string) => { sent.push(`email:${to}`); return true; }),
    whatsapp: vi.fn(async () => { sent.push("whatsapp"); return true; }),
  };
  return { ch, sent };
}

beforeEach(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: "dueno-wk-" } } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "wk-" } } });
});

describe("informe semanal", () => {
  it("cuenta la semana cerrada anterior (lunes a domingo)", async () => {
    const t = await setup();
    const s = await weeklyStats(tenantDb(t.id), "Europe/Madrid", MONDAY_10);
    expect(s).toMatchObject({ from: "2026-11-16", to: "2026-11-22", chats: 2, rubyBookings: 1, recovered: 1, recoveredCents: 1500, completed: 2, revenueCents: 3000, prevRevenueCents: 1500, noShows: 1, newClients: 1, nextWeekBookings: 1 });
    const text = formatWeekly(t.name, s);
    expect(text).toContain("*Tu semana en Barbería Lunes* (16 nov – 22 nov)");
    expect(text).toContain("Ruby atendió 2 conversaciones");
    expect(text).toContain("+100% frente a la anterior");
  });

  it("se envía el lunes desde las 9:00, una sola vez, por correo al dueño", async () => {
    const t = await setup();
    const { ch, sent } = fakeChannels();
    expect(await runWeeklyReport(tenantDb(t.id), t, SUNDAY_12, ch)).toBe(false);
    expect(await runWeeklyReport(tenantDb(t.id), t, MONDAY_08, ch)).toBe(false);
    expect(await runWeeklyReport(tenantDb(t.id), t, MONDAY_10, ch)).toBe(true);
    const again = await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } });
    expect(await runWeeklyReport(tenantDb(t.id), again, MONDAY_10, ch)).toBe(false);
    expect(sent).toEqual([`email:dueno-${t.slug}@ejemplo.es`]);
    expect(ch.whatsapp).not.toHaveBeenCalled();
  });

  it("desactivado en Ajustes: no se envía", async () => {
    const t = await setup({ weekly: false });
    const { ch } = fakeChannels();
    expect(await runWeeklyReport(tenantDb(t.id), t, MONDAY_10, ch)).toBe(false);
    expect(ch.email).not.toHaveBeenCalled();
  });

  it("sin correo que funcione: recurre al WhatsApp del resumen diario", async () => {
    const t = await setup({ owner: false, digestPhone: "+34600999888" });
    const { ch, sent } = fakeChannels();
    expect(await runWeeklyReport(tenantDb(t.id), t, MONDAY_10, ch)).toBe(true);
    expect(sent).toEqual(["whatsapp"]);
  });
});
