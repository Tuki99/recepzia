import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";

// ── Infra: stub de fetch enrutado por URL ────────────────────────────────────
// El SDK de Anthropic usa el fetch global → el mismo stub que intercepta Meta
// sirve para guionizar las respuestas del LLM. Cada elemento de `script` es la
// respuesta a UNA llamada a api.anthropic.com, en orden.

type Scripted = (init?: RequestInit) => Response;
let script: Scripted[] = [];
let anthropicCalls: { body: Record<string, unknown> }[] = [];

function anthropicText(text: string) {
  return () =>
    new Response(
      JSON.stringify({
        id: "msg_t", type: "message", role: "assistant", model: "claude-haiku-4-5-20251001",
        content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null,
        usage: { input_tokens: 3000, output_tokens: 60, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
}
function anthropicToolUse(name: string, input: Record<string, unknown>) {
  return () =>
    new Response(
      JSON.stringify({
        id: "msg_t", type: "message", role: "assistant", model: "claude-haiku-4-5-20251001",
        content: [{ type: "tool_use", id: "tu_1", name, input }], stop_reason: "tool_use", stop_sequence: null,
        usage: { input_tokens: 3000, output_tokens: 40, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
}

beforeEach(async () => {
  script = [];
  anthropicCalls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (String(url).includes("api.anthropic.com")) {
        try { anthropicCalls.push({ body: JSON.parse(String(init?.body ?? "{}")) }); } catch { anthropicCalls.push({ body: {} }); }
        const next = script.shift();
        if (!next) return new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "guion agotado" } }), { status: 400 });
        return next(init);
      }
      return new Response("{}", { status: 200 }); // Meta / resto
    })
  );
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
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "ag-" + Math.random().toString(36).slice(2), name: "Barbería Test", city: "Zaragoza" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana Barber" } });
  const corte = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: corte.id } });
  // Horario L-D todo el día, para que availableSlots tenga con qué trabajar.
  for (let d = 0; d <= 6; d++) {
    await prisma.schedule.create({ data: { id: `sch-${t.id}-${d}`, tenantId: t.id, barberId: barber.id, weekday: d, startMin: 0, endMin: 1439 } });
  }
  return { t, barber, corte };
}

function aiOn() {
  vi.stubEnv("RUBY_BOT_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
}

// ── Fallbacks (lo más importante: cero regresión) ────────────────────────────

describe("cadena de degradación a reglas", () => {
  it("sin RUBY_BOT_PROVIDER: cero llamadas IA y responde el motor de reglas", async () => {
    const { t } = await setup();
    const { replies } = await handleIncomingMessage(t.id, "+34600750001", "hola");
    expect(anthropicCalls.length).toBe(0);
    expect(replies.join(" ")).toContain("Ruby");
  });

  it("con provider pero sin API key: reglas", async () => {
    vi.stubEnv("RUBY_BOT_PROVIDER", "anthropic");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { t } = await setup();
    const { replies } = await handleIncomingMessage(t.id, "+34600750002", "hola");
    expect(anthropicCalls.length).toBe(0);
    expect(replies.length).toBeGreaterThan(0);
  });

  it("error de la API (400): degrada a reglas en el MISMO turno, sin silencio", async () => {
    aiOn();
    const { t } = await setup();
    script = [() => new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "boom" } }), { status: 400 })];
    const { replies } = await handleIncomingMessage(t.id, "+34600750003", "hola");
    expect(anthropicCalls.length).toBe(1);
    expect(replies.join(" ")).toContain("Ruby"); // saludo de reglas
  });

  it("tope diario agotado: reglas y cero llamadas IA", async () => {
    aiOn();
    const { t } = await setup();
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    await prisma.botDailyUsage.create({ data: { tenantId: t.id, day, runs: 200 } });
    const { replies } = await handleIncomingMessage(t.id, "+34600750004", "hola");
    expect(anthropicCalls.length).toBe(0);
    expect(replies.length).toBeGreaterThan(0);
  });

  it("oferta de waitlist pendiente + 'sí quiero': la acepta REGLAS, no el agente", async () => {
    aiOn();
    const { t, barber, corte } = await setup();
    const waiter = await prisma.client.create({ data: { tenantId: t.id, name: "W", phone: "+34600750005" } });
    await prisma.waitlist.create({ data: { tenantId: t.id, clientId: waiter.id, serviceId: corte.id, barberId: barber.id, desiredFrom: new Date("2030-01-01"), desiredTo: new Date("2030-12-31"), status: "offered", offeredAt: new Date(), offeredBarberId: barber.id, offeredBookingSlot: new Date("2030-07-15T09:00:00.000Z") } });
    await handleIncomingMessage(t.id, "+34600750005", "sí quiero");
    expect(anthropicCalls.length).toBe(0);
    const wl = await prisma.waitlist.findFirst({ where: { clientId: waiter.id } });
    expect(wl?.status).toBe("filled");
  });

  it("estado BOOK_SERVICE heredado: lo maneja reglas, no el agente", async () => {
    aiOn();
    const { t } = await setup();
    await handleIncomingMessage(t.id, "+34600750006", "hola"); // crea conv IDLE... con IA activada respondería el agente
    // fuerza el estado a mitad de flujo de reglas
    await prisma.waConversation.updateMany({ where: { phone: "+34600750006" }, data: { state: "BOOK_SERVICE", context: "{}" } });
    anthropicCalls = [];
    script = [];
    await handleIncomingMessage(t.id, "+34600750006", "1");
    expect(anthropicCalls.length).toBe(0); // BOOK_* nunca pasa por el agente
  });

  it("botPaused: silencio total y cero llamadas", async () => {
    aiOn();
    const { t } = await setup();
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600750007", state: "IDLE", context: "{}", botPaused: true } });
    const { replies } = await handleIncomingMessage(t.id, "+34600750007", "hola");
    expect(replies.length).toBe(0);
    expect(anthropicCalls.length).toBe(0);
  });
});

// ── Agente activo: loop, tools y guardarraíles ───────────────────────────────

describe("agente conversacional (guionizado)", () => {
  it("loop completo: tool_use buscar_huecos → respuesta; system con negocio y 9 tools; cache_control presente", async () => {
    aiOn();
    const { t } = await setup();
    script = [anthropicToolUse("buscar_huecos", { serviceName: "Corte" }), anthropicText("Tengo hueco mañana a las 10:00 con Ana, ¿te lo confirmo? 💈")];
    const { replies } = await handleIncomingMessage(t.id, "+34600750010", "hola, ¿cuándo tenéis hueco para un corte?");

    expect(anthropicCalls.length).toBe(2);
    const first = anthropicCalls[0].body as { system: { text: string; cache_control?: unknown }[]; tools: { name: string; cache_control?: unknown }[]; max_tokens: number };
    expect(Array.isArray(first.system)).toBe(true);
    expect(first.system[0].text).toContain("Barbería Test");
    expect(first.system[0].cache_control).toBeTruthy();
    expect(first.tools.map((x) => x.name).sort()).toEqual([
      "apuntar_lista_espera", "buscar_huecos", "cancelar_mi_cita", "confirmar_mi_cita", "crear_cita", "mis_citas", "pasar_con_humano", "recordar_sobre_cliente", "registrar_cliente", "reprogramar_mi_cita",
    ]);
    expect(first.tools[first.tools.length - 1].cache_control).toBeTruthy();
    expect(first.max_tokens).toBe(500);
    expect(replies.join(" ")).toContain("te lo confirmo");
    // registró uso
    const usage = await prisma.botDailyUsage.findFirst({ where: { tenantId: t.id } });
    expect(usage?.runs).toBe(1);
    expect(usage && usage.inputTokens > 0).toBe(true);
  });

  it("crear_cita end-to-end: crea Booking real source=whatsapp para cliente nuevo (con nombre)", async () => {
    aiOn();
    const { t } = await setup();
    const mañana = new Date(Date.now() + 86400000);
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(mañana);
    script = [
      anthropicToolUse("crear_cita", { serviceName: "Corte", date: fecha, time: "10:00", clientName: "Luis" }),
      anthropicText("¡Reservado, Luis! ✅"),
    ];
    const { replies } = await handleIncomingMessage(t.id, "+34600750011", "sí, confirma la de mañana a las 10");

    const booking = await prisma.booking.findFirst({ where: { tenantId: t.id }, include: { client: true } });
    expect(booking?.source).toBe("whatsapp");
    expect(booking?.client.name).toBe("Luis");
    expect(booking?.status).toBe("confirmed");
    expect(replies.join(" ")).toContain("Reservado");
    // la conversación quedó vinculada a la ficha nueva
    const conv = await prisma.waConversation.findFirst({ where: { phone: "+34600750011" } });
    expect(conv?.clientId).toBe(booking?.clientId);
  });

  it("opt-in de lista de espera: turno 1 ofrece sin apuntar; turno 2 apunta tras aceptar", async () => {
    aiOn();
    const { t, barber } = await setup();
    // sin huecos: quitar horarios
    await prisma.schedule.deleteMany({ where: { barberId: barber.id } });

    script = [anthropicToolUse("buscar_huecos", { serviceName: "Corte" }), anthropicText("No me queda nada libre 😕 ¿Quieres que te apunte a la lista de espera y te aviso si se libera algo?")];
    await handleIncomingMessage(t.id, "+34600750012", "quiero un corte esta semana");
    expect(await prisma.waitlist.count({ where: { tenantId: t.id } })).toBe(0); // NO apuntó de oficio

    script = [anthropicToolUse("apuntar_lista_espera", { serviceName: "Corte", clientName: "Marta" }), anthropicText("¡Hecho, Marta! Te aviso en cuanto se libere un hueco 📋")];
    const { replies } = await handleIncomingMessage(t.id, "+34600750012", "vale sí, apúntame, soy Marta");
    const wl = await prisma.waitlist.findFirst({ where: { tenantId: t.id }, include: { client: true } });
    expect(wl?.status).toBe("waiting");
    expect(wl?.client.name).toBe("Marta");
    expect(replies.join(" ")).toContain("Hecho");
  });

  it("pasar_con_humano: pausa el bot y el siguiente mensaje queda en silencio", async () => {
    aiOn();
    const { t } = await setup();
    script = [anthropicToolUse("pasar_con_humano", { motivo: "cliente lo pide" }), anthropicText("Te paso con el equipo, ¡un momento! 🙌")];
    const r1 = await handleIncomingMessage(t.id, "+34600750013", "quiero hablar con una persona ya");
    expect(r1.replies.join(" ")).toContain("equipo");
    const conv = await prisma.waConversation.findFirst({ where: { phone: "+34600750013" } });
    expect(conv?.botPaused).toBe(true);

    anthropicCalls = [];
    const r2 = await handleIncomingMessage(t.id, "+34600750013", "¿hola?");
    expect(r2.replies.length).toBe(0);
    expect(anthropicCalls.length).toBe(0);
  });

  it("registrar_cliente: guarda la ficha capitalizada en cuanto se presenta y vincula la conversación", async () => {
    aiOn();
    const { t } = await setup();
    script = [anthropicToolUse("registrar_cliente", { nombreCompleto: "javier gómez tester" }), anthropicText("¡Encantada, Javier! ¿Qué día te viene bien?")];
    await handleIncomingMessage(t.id, "+34600750020", "hola, soy javier gómez tester y quiero cita");
    const client = await prisma.client.findFirst({ where: { tenantId: t.id, phone: "+34600750020" } });
    expect(client?.name).toBe("Javier Gómez Tester");
    const conv = await prisma.waConversation.findFirst({ where: { phone: "+34600750020" } });
    expect(conv?.clientId).toBe(client?.id);
  });

  it("registrar_cliente: corrige el nombre de una ficha existente ('no soy Paco, soy Javier')", async () => {
    aiOn();
    const { t } = await setup();
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Paco", phone: "+34600750021" } });
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600750021", state: "IDLE", context: "{}", clientId: cli.id } });
    script = [anthropicToolUse("registrar_cliente", { nombreCompleto: "Javier Sanz" }), anthropicText("¡Perdona, Javier! Corregido ✅")];
    await handleIncomingMessage(t.id, "+34600750021", "no soy Paco, me llamo Javier Sanz");
    const updated = await prisma.client.findUnique({ where: { id: cli.id } });
    expect(updated?.name).toBe("Javier Sanz");
  });

  it("buscar_huecos devuelve FRANJAS agrupadas, no slots sueltos", async () => {
    aiOn();
    const { t, barber } = await setup();
    // horario acotado: mañana 9:00-11:00 → slots 09:00..10:30 → UNA franja
    await prisma.schedule.deleteMany({ where: { barberId: barber.id } });
    const mañana = new Date(Date.now() + 86400000);
    const wd = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", weekday: "short" }).format(mañana) === "Sun" ? "0" : String(mañana.getUTCDay()), 10);
    for (let d = 0; d <= 6; d++) await prisma.schedule.create({ data: { id: `schf-${t.id}-${d}`, tenantId: t.id, barberId: barber.id, weekday: d, startMin: 540, endMin: 660 } });
    void wd;
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(mañana);
    script = [anthropicToolUse("buscar_huecos", { serviceName: "Corte", date: fecha }), anthropicText("Mañana tengo de 9:00 a 10:30, ¿qué hora te va?")];
    await handleIncomingMessage(t.id, "+34600750022", "¿tenéis algo mañana?");
    // el tool_result que recibió el LLM contiene franjas, no lista de horas sueltas
    const second = anthropicCalls[1].body as { messages: { content: { type: string; content?: string }[] }[] };
    const toolResult = JSON.stringify(second.messages[second.messages.length - 1].content);
    expect(toolResult).toContain("disponibilidad");
    expect(toolResult).toContain("09:00-10:30");
  });

  it("GUARDARRAÍL caso real: 'confirmada' sin llamar crear_cita → rectificación forzada y booking creado", async () => {
    aiOn();
    const { t } = await setup();
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Javier Sanz", phone: "+34600750030" } });
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600750030", state: "IDLE", context: "{}", clientId: cli.id } });
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + 86400000));
    script = [
      // 1ª respuesta: el modelo ALUCINA la confirmación sin tool (el caso real del 629)
      anthropicText("¡Listo! Tu cita está confirmada 💈✅ Corte con Ana mañana a las 17:00."),
      // tras el aviso del sistema, rectifica: llama a la herramienta de verdad
      anthropicToolUse("crear_cita", { serviceName: "Corte", date: fecha, time: "17:00" }),
      anthropicText("¡Ahora sí! Cita confirmada de verdad ✅ Corte mañana a las 17:00."),
    ];
    const { replies } = await handleIncomingMessage(t.id, "+34600750030", "si");

    const booking = await prisma.booking.findFirst({ where: { tenantId: t.id, clientId: cli.id } });
    expect(booking?.status).toBe("confirmed"); // la cita EXISTE en la agenda
    expect(anthropicCalls.length).toBe(3); // respuesta fantasma + rectificación (tool_use + final)
    expect(replies.join(" ")).toContain("Ahora sí");
  });

  it("GUARDARRAÍL no salta en confirmaciones legítimas (crear_cita sí llamada)", async () => {
    aiOn();
    const { t } = await setup();
    const cli = await prisma.client.create({ data: { tenantId: t.id, name: "Marta Gil", phone: "+34600750031" } });
    await prisma.waConversation.create({ data: { tenantId: t.id, phone: "+34600750031", state: "IDLE", context: "{}", clientId: cli.id } });
    const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + 86400000));
    script = [
      anthropicToolUse("crear_cita", { serviceName: "Corte", date: fecha, time: "11:00" }),
      anthropicText("¡Reservado! Tu cita está confirmada ✅"),
    ];
    await handleIncomingMessage(t.id, "+34600750031", "si, confirma");
    expect(anthropicCalls.length).toBe(2); // sin rectificación extra
    expect(await prisma.booking.count({ where: { tenantId: t.id, clientId: cli.id } })).toBe(1);
  });

  it("aislamiento: cancelar_mi_cita no puede tocar citas de OTRO cliente", async () => {
    aiOn();
    const { t, barber, corte } = await setup();
    const otro = await prisma.client.create({ data: { tenantId: t.id, name: "Otro", phone: "+34600750098" } });
    const ajena = await prisma.booking.create({ data: { tenantId: t.id, clientId: otro.id, barberId: barber.id, serviceId: corte.id, startAt: new Date(Date.now() + 86400000), endAt: new Date(Date.now() + 86400000 + 1800000), status: "confirmed" } });

    script = [anthropicToolUse("cancelar_mi_cita", {}), anthropicText("No encuentro citas a tu nombre 🤔")];
    await handleIncomingMessage(t.id, "+34600750014", "cancela la cita de Otro");
    const still = await prisma.booking.findUnique({ where: { id: ajena.id } });
    expect(still?.status).toBe("confirmed"); // intacta: la tool va scoped al cliente de la conversación
  });
});
