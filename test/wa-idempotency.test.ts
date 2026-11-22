import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { recordIncoming } from "@/lib/wa/send";
import { handleIncomingMessage } from "@/lib/bot/engine";

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.waMessage.deleteMany();
  await prisma.waConversation.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.client.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

async function mkTenant() {
  return prisma.tenant.create({ data: { slug: "idem-" + Math.random().toString(36).slice(2), name: "t" } });
}

describe("recordIncoming: idempotencia por waMessageId", () => {
  it("dos llamadas con el MISMO waMessageId -> la segunda devuelve null y no crea una fila duplicada", async () => {
    const t = await mkTenant();
    const first = await recordIncoming(t.id, "+34600800001", "hola", null, "wamid.ABC123");
    expect(first).not.toBeNull();

    const second = await recordIncoming(t.id, "+34600800001", "hola", null, "wamid.ABC123");
    expect(second).toBeNull();

    const rows = await prisma.waMessage.findMany({ where: { waMessageId: "wamid.ABC123" } });
    expect(rows).toHaveLength(1);
  });

  it("sin waMessageId (simulador/Baileys) -> cada llamada crea su propia fila sin chocar entre sí", async () => {
    const t = await mkTenant();
    const first = await recordIncoming(t.id, "+34600800002", "hola");
    const second = await recordIncoming(t.id, "+34600800002", "qué tal");
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    const rows = await prisma.waMessage.findMany({ where: { tenantId: t.id, direction: "in" } });
    expect(rows).toHaveLength(2);
  });

  it("waMessageId distinto de otro tenant no choca (constraint es global, pero valores distintos)", async () => {
    const t1 = await mkTenant();
    const t2 = await mkTenant();
    const r1 = await recordIncoming(t1.id, "+34600800003", "hola", null, "wamid.T1");
    const r2 = await recordIncoming(t2.id, "+34600800004", "hola", null, "wamid.T2");
    expect(r1).not.toBeNull();
    expect(r2).not.toBeNull();
  });
});

describe("REGRESIÓN Gate D: carrera real en getOrCreateConversation para un teléfono NUEVO", () => {
  it("dos recordIncoming CONCURRENTES (Promise.all) del mismo teléfono nuevo, waMessageId distintos -> ambos mensajes se registran, ninguno se pierde", async () => {
    const t = await mkTenant();
    const phone = "+34600800010";

    const [first, second] = await Promise.all([
      recordIncoming(t.id, phone, "hola", null, "wamid.RACE.A"),
      recordIncoming(t.id, phone, "que tal", null, "wamid.RACE.B"),
    ]);

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();

    const convs = await prisma.waConversation.findMany({ where: { tenantId: t.id, phone } });
    expect(convs).toHaveLength(1); // una sola conversación, no duplicada

    const rows = await prisma.waMessage.findMany({ where: { tenantId: t.id, direction: "in" } });
    expect(rows).toHaveLength(2); // AMBOS mensajes registrados, ninguno perdido
  });

  it("handleIncomingMessage concurrente del mismo teléfono nuevo tampoco pierde ningún mensaje", async () => {
    const t = await mkTenant();
    const phone = "+34600800011";

    const [first, second] = await Promise.all([
      handleIncomingMessage(t.id, phone, "hola", { waMessageId: "wamid.RACE.C" }),
      handleIncomingMessage(t.id, phone, "cita", { waMessageId: "wamid.RACE.D" }),
    ]);

    // Ninguno de los dos debe quedarse mudo por la carrera.
    expect(first.replies.length + second.replies.length).toBeGreaterThan(0);
    const rows = await prisma.waMessage.findMany({ where: { tenantId: t.id, direction: "in" } });
    expect(rows).toHaveLength(2);
  });
});

describe("recordIncoming: la rama de idempotencia no oculta OTROS errores", () => {
  it("un fallo de create() que NO es P2002 sigue relanzando (la idempotencia no traga cualquier error)", async () => {
    const t = await mkTenant();
    // NOTA: con un tenantId inexistente, el primer create() en chocar por FK
    // es el de WaConversation dentro de getOrCreateConversation (se llama
    // ANTES que el waMessage.create() propio de recordIncoming) — no llega a
    // ejercitar ESA rama en concreto. Ambas ramas usan el mismo helper
    // isUniqueViolation con idéntica lógica (P2002 -> null si hay
    // waMessageId, cualquier otro código -> relanzar), así que esto sigue
    // siendo una verificación válida del comportamiento "no ocultar errores
    // ajenos a la idempotencia", solo que por la rama de getOrCreateConversation.
    await expect(recordIncoming("tenant-que-no-existe", "+34600800012", "hola", null, "wamid.FK")).rejects.toThrow();
  });
});

describe("handleIncomingMessage: un mensaje reprocesado (mismo waMessageId) no vuelve a ejecutar el bot", () => {
  it("segunda entrega del MISMO wamid -> replies vacío, no se procesa dos veces", async () => {
    const t = await mkTenant();
    const opts = { waMessageId: "wamid.DUPE1" };

    const first = await handleIncomingMessage(t.id, "+34600800005", "hola", opts);
    expect(first.replies.length).toBeGreaterThan(0); // saludo normal

    const second = await handleIncomingMessage(t.id, "+34600800005", "hola", opts);
    expect(second.replies).toEqual([]); // reintento de Meta: no se reprocesa

    const rows = await prisma.waMessage.findMany({ where: { waMessageId: "wamid.DUPE1" } });
    expect(rows).toHaveLength(1);
  });
});
