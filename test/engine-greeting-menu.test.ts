import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { handleIncomingMessage } from "@/lib/bot/engine";

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "menu-" + Math.random().toString(36).slice(2), name: "t" } });
  const barber = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
  const service = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
  await prisma.barberService.create({ data: { barberId: barber.id, serviceId: service.id } });
  return { t, barber, service };
}

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
  await prisma.waConversation.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.barberService.deleteMany();
  await prisma.service.deleteMany();
  await prisma.client.deleteMany();
  await prisma.barber.deleteMany();
  await prisma.tenant.deleteMany();
});
afterEach(() => vi.unstubAllGlobals());

// Reproduce el bug real reportado: el saludo pinta "1. Reservar / 2. Ver tus
// citas / 3. Cancelar / 4. Horario", pero un número suelto (sin palabra clave)
// caía en intent "unknown" y el bot repetía el saludo en vez de actuar.
describe("Bot: los números del menú de saludo funcionan (no solo palabras clave)", () => {
  it("'1' desde IDLE inicia la reserva (no repite el saludo)", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600300001", "1");
    expect(r.replies.join(" ")).toMatch(/qué te hacemos|servicio/i);
    expect(r.replies.join(" ")).not.toMatch(/Soy \*?Ruby/i); // no es el saludo repetido
  });

  it("'2' desde IDLE muestra las citas (no repite el saludo)", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600300002", "2");
    expect(r.replies.join(" ")).toMatch(/no encuentro citas|próximas citas/i);
  });

  it("'3' desde IDLE inicia cancelación (no repite el saludo)", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600300003", "3");
    expect(r.replies.join(" ")).toMatch(/no veo ninguna cita|cancelado/i);
  });

  it("'4' desde IDLE muestra info/horario (no repite el saludo)", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600300004", "4");
    expect(r.replies.join(" ")).toMatch(/precio|Corte/i);
  });

  it("un número fuera de rango (ej. '9') SÍ cae en el saludo (no rompe nada)", async () => {
    const { t } = await setup();
    const r = await handleIncomingMessage(t.id, "+34600300005", "9");
    expect(r.replies.join(" ")).toMatch(/Soy \*?Ruby/i);
  });

  it("dentro de un flujo de reserva activo, los números siguen siendo opciones del PASO actual (no del menú de saludo)", async () => {
    const { t, service } = await setup();
    const phone = "+34600300006";
    await handleIncomingMessage(t.id, phone, "quiero una cita"); // -> BOOK_SERVICE
    const r = await handleIncomingMessage(t.id, phone, "1"); // elige el servicio nº1, NO "reservar" del menú de saludo
    expect(r.replies.join(" ")).toMatch(new RegExp(service.name)); // avanzó a elegir barbero, mencionando el servicio elegido
  });
});
