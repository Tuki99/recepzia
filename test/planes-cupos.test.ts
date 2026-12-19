import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest";
import { prisma } from "@/lib/db";
import {
  PLANS, FOUNDER, OVERAGE_CENTS, planOf, defaultPlanForVertical, priceCentsFor, quotaLevel, overageFor,
  staffWarning, monthKey, shiftMonth, isMonthKey, monthLabel,
} from "@/lib/plans";
import { countConversation, quotaStatus, quotaBanner, overageReport, overageCsv, type QuotaNotifier } from "@/lib/quota";
import { createTenantFull, updateTenantAdminCore } from "@/lib/tenants";
import { handleIncomingMessage } from "@/lib/bot/engine";
import { VERTICALS } from "@/lib/vertical";

const PREFIX = "pc-";
const rnd = () => Math.random().toString(36).slice(2, 10);
const NOW = new Date("2026-12-10T10:00:00Z");
const H = 3600_000;

async function mkTenant(data: Record<string, unknown> = {}) {
  return prisma.tenant.create({ data: { slug: PREFIX + rnd(), name: "Negocio " + rnd(), ...data } });
}
async function mkConv(tenantId: string, phone = "+346" + Math.floor(10000000 + Math.random() * 89999999)) {
  return prisma.waConversation.create({ data: { tenantId, phone } });
}
function spyNotifier() {
  const admin = vi.fn(async (_s: string, _t: string) => {});
  const tenant = vi.fn(async (_id: string, _t: string) => {});
  return { notify: { admin, tenant } as QuotaNotifier, admin, tenant };
}

afterAll(async () => {
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: PREFIX } } });
});

describe("planes (lib/plans.ts)", () => {
  it("coinciden con la decisión del 18-dic-2026", () => {
    expect(PLANS.solo).toMatchObject({ priceCents: 3900, setupCents: 0, staffMax: 2, conversations: 150 });
    expect(PLANS.equipo).toMatchObject({ priceCents: 6900, setupCents: 0, staffMax: 6, conversations: 500 });
    expect(PLANS.salud).toMatchObject({ priceCents: 8900, setupCents: 14900, staffMax: 6, conversations: 800 });
    expect(PLANS.dental).toMatchObject({ priceCents: 11900, setupCents: 14900, staffMax: 6, conversations: 800 });
    expect(FOUNDER).toEqual({ plan: "equipo", priceCents: 4900, seats: 10 });
    expect(OVERAGE_CENTS).toBe(15);
  });

  it("plan por sector, y los planes antiguos cuentan como Equipo", () => {
    expect(defaultPlanForVertical("dental")).toBe("dental");
    for (const v of ["fisio", "podologia", "clinica"]) expect(defaultPlanForVertical(v)).toBe("salud");
    for (const v of ["barberia", "veterinaria", "taller", "otro", undefined]) expect(defaultPlanForVertical(v)).toBe("equipo");
    // Todo sector conocido tiene un plan válido.
    for (const v of Object.keys(VERTICALS)) expect(PLANS[defaultPlanForVertical(v)]).toBeTruthy();
    expect(planOf("ruby").id).toBe("equipo");
    expect(planOf("ruby_pro").id).toBe("equipo");
    expect(planOf("solo").id).toBe("solo");
    expect(priceCentsFor("equipo", true)).toBe(4900);
    expect(priceCentsFor("dental")).toBe(11900);
  });

  it("niveles de aviso, exceso y profesionales", () => {
    expect(quotaLevel(119, 150)).toBe(0);
    expect(quotaLevel(120, 150)).toBe(80);
    expect(quotaLevel(149, 150)).toBe(80);
    expect(quotaLevel(150, 150)).toBe(100);
    expect(quotaLevel(400, 500)).toBe(80);
    expect(overageFor(150, 150)).toEqual({ extra: 0, cents: 0 });
    expect(overageFor(170, 150)).toEqual({ extra: 20, cents: 300 });
    expect(staffWarning("solo", 2)).toBeNull();
    expect(staffWarning("solo", 3)).toContain("incluye 2");
    expect(staffWarning("equipo", 7)).toContain("incluye 6");
  });

  it("mes en hora de Madrid", () => {
    expect(monthKey(new Date("2026-12-31T22:30:00Z"))).toBe("2026-12");
    expect(monthKey(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01"); // ya es 1 de enero en Madrid
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(isMonthKey("2026-12")).toBe(true);
    expect(isMonthKey("2026-13")).toBe(false);
    expect(isMonthKey("12-2026")).toBe(false);
    expect(monthLabel("2026-12")).toContain("diciembre");
  });
});

describe("contador de conversaciones (ventana de 24 h)", () => {
  it("el mismo cliente cuenta una vez cada 24 h; otro cliente cuenta aparte", async () => {
    const t = await mkTenant();
    const a = await mkConv(t.id);
    const b = await mkConv(t.id);
    const { notify } = spyNotifier();
    expect((await countConversation(t.id, a.id, { now: NOW, notify })).counted).toBe(true);
    expect((await countConversation(t.id, a.id, { now: new Date(NOW.getTime() + 2 * H), notify })).counted).toBe(false);
    expect((await countConversation(t.id, a.id, { now: new Date(NOW.getTime() + 23.9 * H), notify })).counted).toBe(false);
    expect((await countConversation(t.id, b.id, { now: NOW, notify })).counted).toBe(true);
    expect((await countConversation(t.id, a.id, { now: new Date(NOW.getTime() + 24 * H), notify })).counted).toBe(true);
    const row = await prisma.botMonthlyUsage.findUniqueOrThrow({ where: { tenantId_month: { tenantId: t.id, month: "2026-12" } } });
    expect(row.conversations).toBe(3);
  });

  it("dos mensajes simultáneos del mismo cliente cuentan una sola vez", async () => {
    const t = await mkTenant();
    const a = await mkConv(t.id);
    const { notify } = spyNotifier();
    const res = await Promise.all([1, 2, 3, 4].map(() => countConversation(t.id, a.id, { now: NOW, notify })));
    expect(res.filter((r) => r.counted)).toHaveLength(1);
  });

  it("no cuenta una conversación de otro negocio", async () => {
    const t1 = await mkTenant();
    const t2 = await mkTenant();
    const c = await mkConv(t2.id);
    expect((await countConversation(t1.id, c.id, { now: NOW, notify: spyNotifier().notify })).counted).toBe(false);
  });

  it("cada mes empieza de cero", async () => {
    const t = await mkTenant();
    const a = await mkConv(t.id);
    const { notify } = spyNotifier();
    await countConversation(t.id, a.id, { now: new Date("2026-11-30T12:00:00Z"), notify });
    await countConversation(t.id, a.id, { now: new Date("2026-12-01T13:00:00Z"), notify });
    const rows = await prisma.botMonthlyUsage.findMany({ where: { tenantId: t.id }, orderBy: { month: "asc" } });
    expect(rows.map((r) => [r.month, r.conversations])).toEqual([["2026-11", 1], ["2026-12", 1]]);
  });
});

describe("avisos al 80 % y al 100 %", () => {
  it("avisan una sola vez por nivel y mes, al dueño y a Alberto, sin cortar nada", async () => {
    const t = await mkTenant({ plan: "solo" }); // 150 conversaciones
    await prisma.botMonthlyUsage.create({ data: { tenantId: t.id, month: "2026-12", conversations: 118 } });
    const { notify, admin, tenant } = spyNotifier();
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify }); // 119
    expect(tenant).not.toHaveBeenCalled();
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify }); // 120 = 80 %
    expect(tenant).toHaveBeenCalledTimes(1);
    expect(tenant.mock.calls[0][1]).toContain("120 de 150");
    expect(admin).toHaveBeenCalledTimes(1);
    expect(admin.mock.calls[0][1]).toContain(t.slug);
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify }); // 121: sin aviso nuevo
    expect(tenant).toHaveBeenCalledTimes(1);

    await prisma.botMonthlyUsage.update({ where: { tenantId_month: { tenantId: t.id, month: "2026-12" } }, data: { conversations: 149 } });
    const r = await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify }); // 150 = 100 %
    expect(r.counted).toBe(true);
    expect(tenant).toHaveBeenCalledTimes(2);
    expect(tenant.mock.calls[1][1]).toContain("sigue atendiendo");
    expect(admin).toHaveBeenCalledTimes(2);
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify }); // 151: se cuenta, sin aviso
    expect(tenant).toHaveBeenCalledTimes(2);
    expect((await prisma.botMonthlyUsage.findUniqueOrThrow({ where: { tenantId_month: { tenantId: t.id, month: "2026-12" } } })).conversations).toBe(151);
    expect(await prisma.auditLog.count({ where: { tenantId: t.id, action: { in: ["quota.80", "quota.100"] } } })).toBe(2);
  });

  it("si salta directamente al 100 % (cambio de plan), solo manda el del 100 %", async () => {
    const t = await mkTenant({ plan: "solo" });
    await prisma.botMonthlyUsage.create({ data: { tenantId: t.id, month: "2026-12", conversations: 300 } });
    const { notify, tenant } = spyNotifier();
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify });
    await countConversation(t.id, (await mkConv(t.id)).id, { now: NOW, notify });
    expect(tenant).toHaveBeenCalledTimes(1);
    expect(tenant.mock.calls[0][1]).toContain("Has llegado");
  });

  it("aviso del panel del dueño solo desde el 80 %", async () => {
    const t = await mkTenant({ plan: "equipo" });
    const month = monthKey(new Date());
    expect(quotaBanner(await quotaStatus(t))).toBeNull();
    await prisma.botMonthlyUsage.create({ data: { tenantId: t.id, month, conversations: 400 } });
    const s = await quotaStatus(t);
    expect(s).toMatchObject({ used: 400, quota: 500, level: 80, planLabel: "Equipo" });
    expect(quotaBanner(s)).toMatchObject({ tone: "info", text: expect.stringContaining("400 de 500") });
    await prisma.botMonthlyUsage.update({ where: { tenantId_month: { tenantId: t.id, month } }, data: { conversations: 520 } });
    expect(quotaBanner(await quotaStatus(t))?.tone).toBe("warn");
  });
});

describe("informe mensual de exceso", () => {
  it("cuenta el exceso sobre lo facturable, sin la prueba, y lista las altas pendientes", async () => {
    const month = "2031-03"; // mes propio del test
    const solo = await mkTenant({ plan: "solo", status: "active", mrrCents: 3900 });
    const enPrueba = await mkTenant({ plan: "solo", status: "trial" });
    const salud = await mkTenant({ plan: "salud", status: "active", mrrCents: 8900 });
    const saludFacturada = await mkTenant({ plan: "salud", status: "active", setupFeeBilled: true });
    const antiguo = await mkTenant({ plan: "ruby_pro", status: "active" });
    const bajaSinUso = await mkTenant({ plan: "solo", status: "churned" });
    await prisma.botMonthlyUsage.createMany({
      data: [
        { tenantId: solo.id, month, conversations: 170 },
        { tenantId: enPrueba.id, month, conversations: 300, trialConversations: 300 },
        { tenantId: salud.id, month, conversations: 500 },
        { tenantId: antiguo.id, month, conversations: 510 },
      ],
    });
    for (let i = 0; i < 3; i++) await prisma.barber.create({ data: { tenantId: solo.id, name: "P" + i } });

    const r = await overageReport(month);
    const row = (id: string) => r.rows.find((x) => x.tenantId === id);
    expect(row(solo.id)).toMatchObject({ plan: "Solo", conversations: 170, billable: 170, extra: 20, extraCents: 300, setupPendingCents: 0, staffCount: 3 });
    expect(row(solo.id)?.staffWarning).toContain("incluye 2");
    expect(row(enPrueba.id)).toMatchObject({ conversations: 300, trialConversations: 300, billable: 0, extra: 0, extraCents: 0 });
    expect(row(salud.id)).toMatchObject({ extra: 0, setupPendingCents: 14900 });
    expect(row(saludFacturada.id)).toMatchObject({ conversations: 0, setupPendingCents: 0 });
    expect(row(antiguo.id)).toMatchObject({ plan: "Equipo", planIsLegacy: true, extra: 10, extraCents: 150 });
    expect(row(bajaSinUso.id)).toBeUndefined();
    // Ordenado por importe: el de más exceso primero.
    const mine = r.rows.filter((x) => [solo.id, antiguo.id].includes(x.tenantId));
    expect(mine[0].tenantId).toBe(solo.id);

    const csv = overageCsv(r);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("Importe exceso (€ sin IVA)");
    expect(csv).toContain(`${month},${solo.name},${solo.slug},Activa,Solo,No,"39,00",150,170,0,170,20,"3,00","0,00",3,`);
  });

  it("el CSV neutraliza fórmulas en el nombre del negocio", async () => {
    const t = await mkTenant({ name: "=HYPERLINK(\"x\")" });
    const r = await overageReport("2031-04");
    expect(overageCsv(r)).toContain(`"'=HYPERLINK(""x"")"`);
    await prisma.tenant.delete({ where: { id: t.id } });
  });
});

describe("alta y ficha del admin", () => {
  it("el alta pone la prueba de 14 días y el plan y precio de su sector", async () => {
    const stamp = rnd();
    const r = await createTenantFull({
      name: `Clínica Dental ${stamp}`,
      vertical: "dental",
      services: [{ name: "Revisión", durationMin: 30, priceEur: 40 }],
      barbers: [{ name: "Dra. Uno", serviceNames: [], week: [] }],
      owner: { name: "Dueña", email: `pc-${stamp}@x.com` },
    });
    if (!r.ok) throw new Error(r.error);
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: r.tenantId } });
    await prisma.tenant.update({ where: { id: t.id }, data: { slug: PREFIX + t.slug } }); // limpieza en afterAll
    expect(t.plan).toBe("dental");
    expect(t.mrrCents).toBe(11900);
    expect(t.status).toBe("trial");
    const days = (t.trialEndsAt!.getTime() - t.createdAt.getTime()) / 86400_000;
    expect(Math.round(days)).toBe(14);
    expect(t.founder).toBe(false);
  });

  it("valida el plan y guarda si el alta está facturada", async () => {
    const t = await mkTenant({ plan: "salud" });
    expect(await updateTenantAdminCore(t.id, { plan: "ruby" }, "t")).toMatchObject({ ok: false });
    expect(await updateTenantAdminCore(t.id, { plan: "premium" }, "t")).toMatchObject({ ok: false });
    expect(await updateTenantAdminCore(t.id, { plan: "dental", mrrCents: 11900, setupFeeBilled: true }, "t")).toEqual({ ok: true });
    expect(await prisma.tenant.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ plan: "dental", mrrCents: 11900, setupFeeBilled: true });
  });

  it("fundador: solo en Equipo, precio fijo de 49 € y máximo 10 plazas (las bajas no ocupan)", async () => {
    const before = await prisma.tenant.count({ where: { founder: true, status: { not: "churned" } } });
    expect(before).toBe(0);
    const solo = await mkTenant({ plan: "solo" });
    expect(await updateTenantAdminCore(solo.id, { founder: true }, "t")).toMatchObject({ ok: false, error: expect.stringContaining("Equipo") });

    const ids: string[] = [];
    for (let i = 0; i < 10; i++) {
      const t = await mkTenant({ plan: "equipo", mrrCents: 6900 });
      const res = await updateTenantAdminCore(t.id, { founder: true, mrrCents: 6900 }, "t");
      expect(res).toEqual({ ok: true });
      ids.push(t.id);
    }
    expect((await prisma.tenant.findUniqueOrThrow({ where: { id: ids[0] } })).mrrCents).toBe(4900);
    const once = await mkTenant({ plan: "equipo" });
    expect(await updateTenantAdminCore(once.id, { founder: true }, "t")).toMatchObject({ ok: false, error: expect.stringContaining("10 plazas") });
    // Volver a guardar un fundador que ya lo es no choca con el límite.
    expect(await updateTenantAdminCore(ids[0], { founder: true, name: "Fundador uno" }, "t")).toEqual({ ok: true });
    // No se puede sacar a un fundador de Equipo sin quitarle antes la marca.
    expect(await updateTenantAdminCore(ids[1], { plan: "solo" }, "t")).toMatchObject({ ok: false });
    // Una baja libera la plaza.
    await prisma.tenant.update({ where: { id: ids[9] }, data: { status: "churned" } });
    expect(await updateTenantAdminCore(once.id, { founder: true }, "t")).toEqual({ ok: true });
    // Quitar la marca.
    expect(await updateTenantAdminCore(once.id, { founder: false, mrrCents: 6900 }, "t")).toEqual({ ok: true });
    expect(await prisma.tenant.findUniqueOrThrow({ where: { id: once.id } })).toMatchObject({ founder: false, mrrCents: 6900 });
    await prisma.tenant.updateMany({ where: { id: { in: ids } }, data: { founder: false } });
  });
});

// ── Enganche con el bot: la IA real cuenta; el simulador y las reglas no ──────
describe("el bot cuenta las conversaciones de la IA", () => {
  let script: (() => Response)[] = [];
  const anthropicText = (text: string) => () =>
    new Response(
      JSON.stringify({
        id: "msg_t", type: "message", role: "assistant", model: "claude-haiku-4-5-20251001",
        content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null,
        usage: { input_tokens: 3000, output_tokens: 60, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );

  beforeEach(() => {
    script = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: RequestInfo | URL) => {
        if (String(url).includes("api.anthropic.com")) {
          const next = script.shift();
          if (!next) return new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "guion agotado" } }), { status: 400 });
          return next();
        }
        return new Response("{}", { status: 200 });
      })
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function setup() {
    const t = await mkTenant({ city: "Zaragoza" });
    const b = await prisma.barber.create({ data: { tenantId: t.id, name: "Ana" } });
    const s = await prisma.service.create({ data: { tenantId: t.id, name: "Corte", durationMin: 30, priceCents: 1500 } });
    await prisma.barberService.create({ data: { barberId: b.id, serviceId: s.id } });
    return t;
  }
  const used = async (tenantId: string) =>
    (await prisma.botMonthlyUsage.findUnique({ where: { tenantId_month: { tenantId, month: monthKey(new Date()) } } }))?.conversations ?? 0;

  it("respuesta de la IA por WhatsApp: cuenta 1, y el segundo mensaje del día no suma", async () => {
    vi.stubEnv("RUBY_BOT_PROVIDER", "anthropic");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const t = await setup();
    script = [anthropicText("¡Hola! ¿Qué te apetece hacerte?"), anthropicText("Tenemos corte por 15 €.")];
    await handleIncomingMessage(t.id, "+34600760001", "hola");
    await handleIncomingMessage(t.id, "+34600760001", "¿qué precios tenéis?");
    expect(await used(t.id)).toBe(1);
  });

  it("el simulador del panel no gasta cupo", async () => {
    vi.stubEnv("RUBY_BOT_PROVIDER", "anthropic");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    const t = await setup();
    script = [anthropicText("¡Hola! ¿Qué te apetece hacerte?")];
    const { replies } = await handleIncomingMessage(t.id, "+34600760002", "hola", { simulated: true });
    expect(replies.join(" ")).toContain("Hola");
    expect(await used(t.id)).toBe(0);
  });

  it("sin IA (respuestas básicas de reglas) no cuenta", async () => {
    const t = await setup();
    const { replies } = await handleIncomingMessage(t.id, "+34600760003", "hola");
    expect(replies.length).toBeGreaterThan(0);
    expect(await used(t.id)).toBe(0);
  });
});
