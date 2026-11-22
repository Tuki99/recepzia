import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { settleWaitlistForBooking, recoverGapForBooking } from "@/lib/waitlist";

// Guiones de la API de Anthropic (mismo patrón que bot-agent.test.ts)
type Scripted = () => Response;
let script: Scripted[] = [];
let anthropicCalls: { body: Record<string, unknown> }[] = [];
const aText = (text: string) => () =>
  new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: text ? [{ type: "text", text }] : [], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } }), { status: 200, headers: { "content-type": "application/json" } });
const aTool = (name: string, input: Record<string, unknown>) => () =>
  new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "tool_use", id: "tu1", name, input }], stop_reason: "tool_use", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } }), { status: 200, headers: { "content-type": "application/json" } });

beforeEach(async () => {
  script = [];
  anthropicCalls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url).includes("api.anthropic.com")) {
      try { anthropicCalls.push({ body: JSON.parse(String(init?.body ?? "{}")) }); } catch { anthropicCalls.push({ body: {} }); }
      const next = script.shift();
      if (!next) return new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "guion agotado" } }), { status: 400 });
      return next();
    }
    return new Response("{}", { status: 200 });
  }));
  await prisma.botDailyUsage.deleteMany();
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

async function setup(extra: Record<string, unknown> = {}) {
  const t = await prisma.tenant.create({ data: { slug: "vd-" + Math.random().toString(36).slice(2), name: "Barbería V", ...extra } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana Barber" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  for (let d = 0; d <= 6; d++) await prisma.schedule.create({ data: { id: `sv-${t.id}-${d}`, tenantId: t.id, barberId: barber.id, weekday: d, startMin: 0, endMin: 1439 } });
  return { t, barber, corte };
}
const aiOn = () => { vi.stubEnv("RUBY_BOT_PROVIDER", "anthropic"); vi.stubEnv("ANTHROPIC_API_KEY", "k"); };

// ── B1: memoria y guardarraíles ──────────────────────────────────────────────

describe("memoria del agente (historial 30)", () => {
  it("un dato dicho 20 mensajes atrás sigue visible para el agente", async () => {
    aiOn();
    const { t } = await setup();
    const conv = await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600810001", state: "IDLE", context: "{}" } });
    // Sembrar 24 mensajes de relleno DESPUÉS del dato clave
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "quiero el miércoles a las 9 con Israel" } });
    for (let i = 0; i < 24; i++) {
      await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: i % 2 ? "out" : "in", body: `relleno ${i}` } });
    }
    script = [aText("Claro, lo tengo: miércoles a las 9 💈")];
    await handleIncomingMessage(t.id, "+34600810001", "¿lo tienes todo?");
    const msgs = (anthropicCalls[0].body as { messages: { content: unknown }[] }).messages;
    const all = JSON.stringify(msgs);
    expect(all).toContain("miércoles a las 9 con Israel"); // con take:12 esto fallaba
  });
});

describe("guardarraíl promesa-sin-acción", () => {
  it("'Déjame buscar…' sin tools → rectificación forzada que SÍ busca", async () => {
    aiOn();
    const { t } = await setup();
    script = [
      aText("Déjame buscar huecos para mañana… un momento 😊"), // promesa vacía (caso real)
      aTool("buscar_huecos", { serviceName: "Corte" }),
      aText("Mañana tengo de 9:00 a 13:00, ¿qué hora te va?"),
    ];
    const { replies } = await handleIncomingMessage(t.id, "+34600810002", "¿tienes algo mañana para un corte?");
    expect(anthropicCalls.length).toBe(3); // borrador + rectificación (tool + final)
    expect(replies.join(" ")).toContain("9:00");
    expect(replies.join(" ")).not.toContain("Déjame buscar");
  });
});

describe("escalada a humano bien rematada", () => {
  it("pasar_con_humano con respuesta vacía → despedida por defecto (nunca el fallback robótico)", async () => {
    aiOn();
    const { t } = await setup();
    script = [aTool("pasar_con_humano", { motivo: "cliente enfadado" }), aText("")];
    const { replies } = await handleIncomingMessage(t.id, "+34600810003", "esto es una vergüenza, quiero hablar con una persona");
    expect(replies.join(" ")).toContain("Te paso con el equipo");
    const conv = await prisma.waConversation.findFirst({ where: { phone: "+34600810003" } });
    expect(conv?.botPaused).toBe(true);
  });

  it("respuesta robótica sin escalada → la descarta y responden las reglas", async () => {
    aiOn();
    const { t } = await setup();
    script = [aText("")]; // answer vacío → runAgent devuelve el fallback robótico
    const { replies } = await handleIncomingMessage(t.id, "+34600810004", "gjkdfgjkdf");
    expect(replies.length).toBeGreaterThan(0);
    expect(replies.join(" ")).not.toContain("No he sabido responder");
  });
});

// ── B2: waitlist pro ─────────────────────────────────────────────────────────

describe("settleWaitlistForBooking", () => {
  it("al conseguir cita, sus esperas del MISMO servicio pasan a filled (otros servicios/clientes intactos)", async () => {
    const { t, barber, corte } = await setup();
    const barba = await prisma.service.create({ data: { tenantId: t.id, name: "Barba", durationMin: 20, priceCents: 1000 } });
    const c1 = await prisma.client.create({ data: { tenantId: t.id, name: "A", phone: "+34600810010" } });
    const c2 = await prisma.client.create({ data: { tenantId: t.id, name: "B", phone: "+34600810011" } });
    const mk = (clientId: string, serviceId: string, status = "waiting") =>
      prisma.waitlist.create({ data: { tenantId: t.id, clientId, serviceId, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status } });
    const w1 = await mk(c1.id, corte.id);            // debe pasar a filled
    const w2 = await mk(c1.id, corte.id, "offered"); // duplicada ofertada → filled también
    const w3 = await mk(c1.id, barba.id);            // otro servicio → intacta
    const w4 = await mk(c2.id, corte.id);            // otro cliente → intacta

    const n = await settleWaitlistForBooking(tenantDb(t.id), c1.id, corte.id);
    expect(n).toBe(2);
    expect((await prisma.waitlist.findUnique({ where: { id: w1.id } }))?.status).toBe("filled");
    expect((await prisma.waitlist.findUnique({ where: { id: w2.id } }))?.status).toBe("filled");
    expect((await prisma.waitlist.findUnique({ where: { id: w3.id } }))?.status).toBe("waiting");
    expect((await prisma.waitlist.findUnique({ where: { id: w4.id } }))?.status).toBe("waiting");
  });

  it("crear_cita del bot limpia la espera del cliente (caso real del 629)", async () => {
    aiOn();
    const { t, barber, corte } = await setup();
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Javier Sanz", phone: "+34600810012" } });
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600810012", state: "IDLE", context: "{}", clientId: cli.id } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: cli.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date(), desiredTo: new Date(Date.now() + 30 * 86400000), status: "waiting" } });
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + 86400000));
    script = [aTool("crear_cita", { serviceName: "Corte", date: fecha, time: "11:00" }), aText("¡Reservado! ✅")];
    await handleIncomingMessage(t.id, "+34600810012", "si, confirma");
    expect(await prisma.booking.count({ where: { clientId: cli.id, status: "confirmed" } })).toBe(1);
    expect(await prisma.waitlist.count({ where: { clientId: cli.id, status: "waiting" } })).toBe(0); // limpiada
  });
});

describe("offerGap con fidelidad", () => {
  const SLOT = new Date("2030-07-15T09:00:00.000Z");
  async function trigger(t: { id: string }, barberId: string, corteId: string) {
    const owner = await prisma.client.create({ data: { tenantId: t.id, name: "Dueño", phone: "+34600810099" + Math.floor(Math.random() * 9) } });
    const cancelled = await prisma.booking.create({ data: { tenantId: t.id, clientId: owner.id, barberId, serviceId: corteId, startAt: SLOT, endAt: new Date(SLOT.getTime() + 1800000), status: "cancelled" } });
    await recoverGapForBooking(t.id, cancelled.id);
  }
  const mkW = (t: { id: string }, clientId: string, serviceId: string, barberId: string, priority = 0, createdAt = new Date("2030-01-01")) =>
    prisma.waitlist.create({ data: { tenantId: t.id, clientId, serviceId, barberId, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "waiting", priority, createdAt } });

  it("a igual prioridad, el VIP recibe la oferta antes que el antiguo", async () => {
    const { t, barber, corte } = await setup();
    const viejo = await prisma.client.create({ data: { tenantId: t.id, name: "Antiguo", phone: "+34600810020" } });
    const vip = await prisma.client.create({ data: { tenantId: t.id, name: "Vip", phone: "+34600810021", vip: true } });
    const wViejo = await mkW(t, viejo.id, corte.id, barber.id, 0, new Date("2030-01-01"));
    const wVip = await mkW(t, vip.id, corte.id, barber.id, 0, new Date("2030-06-01"));
    await trigger(t, barber.id, corte.id);
    expect((await prisma.waitlist.findUnique({ where: { id: wVip.id } }))?.status).toBe("offered");
    expect((await prisma.waitlist.findUnique({ where: { id: wViejo.id } }))?.status).toBe("waiting");
  });

  it("la prioridad manual gana incluso al VIP", async () => {
    const { t, barber, corte } = await setup();
    const vip = await prisma.client.create({ data: { tenantId: t.id, name: "Vip", phone: "+34600810022", vip: true } });
    const prio = await prisma.client.create({ data: { tenantId: t.id, name: "Priorizado", phone: "+34600810023" } });
    const wVip = await mkW(t, vip.id, corte.id, barber.id, 0);
    const wPrio = await mkW(t, prio.id, corte.id, barber.id, 10);
    await trigger(t, barber.id, corte.id);
    expect((await prisma.waitlist.findUnique({ where: { id: wPrio.id } }))?.status).toBe("offered");
    expect((await prisma.waitlist.findUnique({ where: { id: wVip.id } }))?.status).toBe("waiting");
  });
});

// ── F1/F2 vendible: € recuperados y recordatorio interactivo ────────────────

describe("€ recuperados (aggregate)", () => {
  it("suma solo bookings fromWaitlist no cancelados", async () => {
    const { t, barber, corte } = await setup();
    const c = await prisma.client.create({ data: { tenantId: t.id, name: "R", phone: "+34600830001" } });
    const mk = (fromWaitlist: boolean, status: string, price = 1500) =>
      prisma.booking.create({ data: { tenantId: t.id, clientId: c.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(), endAt: new Date(Date.now() + 1800000), status, fromWaitlist, priceCents: price } });
    await mk(true, "confirmed", 1500);
    await mk(true, "completed", 2200);
    await mk(true, "cancelled", 9900); // no cuenta
    await mk(false, "confirmed", 5000); // no es rescate
    const agg = await prisma.booking.aggregate({ _count: true, _sum: { priceCents: true }, where: { tenantId: t.id, fromWaitlist: true, status: { not: "cancelled" } } });
    expect(agg._count).toBe(2);
    expect(agg._sum.priceCents).toBe(3700);
  });
});

describe("recordatorio interactivo", () => {
  it("'sí' tras un recordatorio (sin oferta pendiente) → confirmar_mi_cita → cita confirmed", async () => {
    aiOn();
    const { t, barber, corte } = await setup();
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Rec", phone: "+34600830010" } });
    const conv = await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600830010", state: "IDLE", context: "{}", clientId: cli.id } });
    const b = await prisma.booking.create({ data: { tenantId: t.id, clientId: cli.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(Date.now() + 20 * 3600000), endAt: new Date(Date.now() + 20 * 3600000 + 1800000), status: "pending" } });
    // el recordatorio del cron queda en el historial (kind system)
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "out", kind: "system", body: "Te recordamos tu cita: *Corte* con *Ana* mañana. Responde *SÍ* para confirmar tu asistencia, o *CANCELAR* si no puedes venir 🙏" } });

    script = [aTool("confirmar_mi_cita", {}), aText("¡Confirmadísimo! Te esperamos mañana 💈")];
    const { replies } = await handleIncomingMessage(t.id, "+34600830010", "sí");
    expect(replies.join(" ")).toContain("esperamos");
    const after = await prisma.booking.findUnique({ where: { id: b.id } });
    expect(after?.status).toBe("confirmed");
    expect(after?.confirmedAt).toBeTruthy();
  });
});

// ── B3: blacklist por abuso ──────────────────────────────────────────────────

describe("blacklist automática por abuso", () => {
  it("flag OFF: la tool bloquear_por_abuso NO se ofrece al modelo", async () => {
    aiOn();
    const { t } = await setup(); // autoBlockAbuse default false
    script = [aText("Hola 😊")];
    await handleIncomingMessage(t.id, "+34600810030", "hola");
    const tools = (anthropicCalls[0].body as { tools: { name: string }[] }).tools.map((x) => x.name);
    expect(tools).not.toContain("bloquear_por_abuso");
  });

  it("flag ON: bloquea al reincidente, audita, y después el bot calla", async () => {
    aiOn();
    const { t } = await setup({ autoBlockAbuse: true });
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Grosero", phone: "+34600810031" } });
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600810031", state: "IDLE", context: "{}", clientId: cli.id } });
    script = [aTool("bloquear_por_abuso", { motivo: "insultos reiterados" }), aText("Lo siento, no toleramos faltas de respeto. Quedas bloqueado; si crees que es un error, contacta con el local.")];
    const r1 = await handleIncomingMessage(t.id, "+34600810031", "eres una mierda de bot, gilipollas");
    const tools = (anthropicCalls[0].body as { tools: { name: string }[] }).tools.map((x) => x.name);
    expect(tools).toContain("bloquear_por_abuso");
    expect(r1.replies.join(" ")).toContain("bloqueado");
    expect((await prisma.client.findUnique({ where: { id: cli.id } }))?.blocked).toBe(true);
    expect(await prisma.auditLog.count({ where: { action: "client.autoblock" } })).toBe(1);

    anthropicCalls = [];
    const r2 = await handleIncomingMessage(t.id, "+34600810031", "hola?");
    expect(r2.replies.length).toBe(0); // silencio
    expect(anthropicCalls.length).toBe(0); // sin gastar IA
  });
});
