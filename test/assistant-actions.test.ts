import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { proposingTools, signProposals, executeProposal, type PendingAction } from "@/lib/ai/actions";
import { signActionProposal } from "@/lib/jwt";

// Ruby propone, el dueño confirma: el modelo nunca ejecuta, la tarjeta enseña
// lo que se tocará de verdad y el token firmado vale una vez, para su negocio
// y su usuario.
const created: string[] = [];
afterEach(async () => {
  const where = { tenantId: { in: created.splice(0) } };
  await prisma.auditLog.deleteMany({ where });
  await prisma.client.deleteMany({ where });
  await prisma.service.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: where.tenantId } });
});

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "act-" + Math.random().toString(36).slice(2), name: "Barbería A" } });
  created.push(t.id);
  const c = await prisma.client.create({ data: { tenantId: t.id, name: "Jorge Prueba", phone: "+34600700001" } });
  const ctx = { role: "owner", actor: "dueno@test", tenantId: t.id, db: tenantDb(t.id) };
  return { t, c, ctx };
}

/** Camino real: el modelo llama a la herramienta → propuesta → tarjeta firmada. */
async function propose(ctx: { tenantId: string } & Parameters<ReturnType<typeof proposingTools>[number]["run"]>[1], tool: string, args: Record<string, unknown>, userId = "u1") {
  const pending: PendingAction[] = [];
  const out = await proposingTools(pending).find((x) => x.name === tool)!.run(args, ctx);
  const cards = await signProposals(pending, { tenantId: ctx.tenantId, userId });
  return { out: out as { estado: string }, card: cards[0] };
}

describe("acciones del asistente", () => {
  it("la herramienta del modelo solo propone: no cambia la base de datos", async () => {
    const { c, ctx } = await setup();
    const { out, card } = await propose(ctx, "set_client_vip", { clientName: "Jorge", vip: true });
    expect(out.estado).toBe("propuesta_pendiente_de_confirmacion");
    expect(card.lines).toContainEqual(["Cliente", "Jorge Prueba · +34600700001"]);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: c.id } })).vip).toBe(false);
  });

  it("enviar WhatsApp no se ofrece desde el chat", () => {
    expect(proposingTools([]).find((x) => x.name === "send_whatsapp")).toBeUndefined();
  });

  it("al confirmar se ejecuta exactamente una vez", async () => {
    const { t, c, ctx } = await setup();
    const { card } = await propose(ctx, "set_client_vip", { clientName: "Jorge", vip: true });
    expect(card.title).toBe("Cambiar VIP");
    const first = await executeProposal(card.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(first.ok).toBe(true);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: c.id } })).vip).toBe(true);
    const again = await executeProposal(card.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error).toMatch(/ya se confirm/);
    expect(await prisma.auditLog.count({ where: { tenantId: t.id, action: "ai.action.confirmed" } })).toBe(1);
  });

  it("rechaza el token en otro negocio o con otro usuario, sin ejecutar", async () => {
    const a = await setup();
    const b = await setup();
    const { card } = await propose(a.ctx, "set_client_vip", { clientName: "Jorge", vip: true });
    expect((await executeProposal(card.token, { tenantId: b.t.id, userId: "u1" }, b.ctx)).ok).toBe(false);
    expect((await executeProposal(card.token, { tenantId: a.t.id, userId: "otro" }, a.ctx)).ok).toBe(false);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: a.c.id } })).vip).toBe(false);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: b.c.id } })).vip).toBe(false);
  });

  it("rechaza tokens manipulados y acciones excluidas aunque estén firmadas", async () => {
    const { t, ctx } = await setup();
    const { card } = await propose(ctx, "set_client_vip", { clientName: "Jorge", vip: true });
    const parts = card.token.split(".");
    const forged = [parts[0], Buffer.from(JSON.stringify({ t: t.id, u: "u1", tool: "set_client_block", args: { clientName: "Jorge", blocked: true }, n: "x" })).toString("base64url"), parts[2]].join(".");
    expect((await executeProposal(forged, { tenantId: t.id, userId: "u1" }, ctx)).ok).toBe(false);
    const wa = await signActionProposal({ t: t.id, u: "u1", tool: "send_whatsapp", args: { text: "hola" }, n: "n-wa" });
    expect((await executeProposal(wa, { tenantId: t.id, userId: "u1" }, ctx)).ok).toBe(false);
  });

  it("«Barba» toca Barba aunque «Corte + Barba» vaya antes en la lista", async () => {
    const { t, ctx } = await setup();
    const cb = await prisma.service.create({ data: { tenantId: t.id, name: "Corte + Barba", priceCents: 2200, sortOrder: 0 } });
    const b = await prisma.service.create({ data: { tenantId: t.id, name: "Barba", priceCents: 1000, sortOrder: 1 } });
    const { card } = await propose(ctx, "update_service", { serviceName: "Barba", newPriceEur: 11 });
    expect(card.lines).toContainEqual(["Servicio", "Barba"]);
    expect((await executeProposal(card.token, { tenantId: t.id, userId: "u1" }, ctx)).ok).toBe(true);
    expect((await prisma.service.findUniqueOrThrow({ where: { id: b.id } })).priceCents).toBe(1100);
    expect((await prisma.service.findUniqueOrThrow({ where: { id: cb.id } })).priceCents).toBe(2200);
  });

  it("si el nombre es ambiguo no hay tarjeta: Ruby tiene que preguntar", async () => {
    const { t, ctx } = await setup();
    await prisma.service.create({ data: { tenantId: t.id, name: "Barba larga" } });
    await prisma.service.create({ data: { tenantId: t.id, name: "Barba corta" } });
    const { out, card } = await propose(ctx, "update_service", { serviceName: "barba", newPriceEur: 12 });
    expect(out.estado).toBe("sin_propuesta");
    expect(card).toBeUndefined();
  });

  it("si los datos cambian entre la propuesta y la confirmación, no ejecuta", async () => {
    const { t, c, ctx } = await setup();
    const { card } = await propose(ctx, "set_client_vip", { clientName: "Jorge", vip: true });
    await prisma.client.create({ data: { tenantId: t.id, name: "Jorge Otro", phone: "+34600700002" } }); // ahora «Jorge» es ambiguo
    const r = await executeProposal(card.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(r.ok).toBe(false);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: c.id } })).vip).toBe(false);
  });

  it("si la herramienta falla, devuelve el motivo y lo marca como fallido", async () => {
    const { t, ctx } = await setup();
    // Cliente que existe al proponer pero se borra antes de confirmar
    const tmp = await prisma.client.create({ data: { tenantId: t.id, name: "Temporal Único", phone: "+34600700009" } });
    const { card } = await propose(ctx, "set_client_vip", { clientPhone: "+34600700009", vip: true });
    await prisma.client.delete({ where: { id: tmp.id } });
    const r = await executeProposal(card.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(r.ok).toBe(false);
  });
});
