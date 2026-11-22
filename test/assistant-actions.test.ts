import { describe, it, expect, afterEach } from "vitest";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { proposingTools, signProposals, executeProposal, type PendingAction } from "@/lib/ai/actions";
import { signActionProposal } from "@/lib/jwt";

// Ruby propone, el dueño confirma: el modelo nunca ejecuta y el token firmado
// solo vale una vez, para su negocio y su usuario.
const created: string[] = [];
afterEach(async () => {
  const where = { tenantId: { in: created.splice(0) } };
  await prisma.auditLog.deleteMany({ where });
  await prisma.client.deleteMany({ where });
  await prisma.tenant.deleteMany({ where: { id: where.tenantId } });
});

async function setup() {
  const t = await prisma.tenant.create({ data: { slug: "act-" + Math.random().toString(36).slice(2), name: "Barbería A" } });
  created.push(t.id);
  const c = await prisma.client.create({ data: { tenantId: t.id, name: "Jorge Prueba", phone: "+34600700001" } });
  const ctx = { role: "owner", actor: "dueno@test", tenantId: t.id, db: tenantDb(t.id) };
  return { t, c, ctx };
}

describe("acciones del asistente", () => {
  it("la herramienta del modelo solo propone: no cambia la base de datos", async () => {
    const { t, c, ctx } = await setup();
    const pending: PendingAction[] = [];
    const vip = proposingTools(pending).find((x) => x.name === "set_client_vip")!;
    const out = (await vip.run({ clientName: "Jorge", vip: true }, ctx)) as { estado: string };
    expect(out.estado).toBe("propuesta_pendiente_de_confirmacion");
    expect(pending).toHaveLength(1);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: c.id } })).vip).toBe(false);
    expect(t.id).toBeTruthy();
  });

  it("enviar WhatsApp no se ofrece desde el chat", () => {
    expect(proposingTools([]).find((x) => x.name === "send_whatsapp")).toBeUndefined();
  });

  it("al confirmar se ejecuta exactamente una vez", async () => {
    const { t, c, ctx } = await setup();
    const [p] = await signProposals([{ tool: "set_client_vip", args: { clientName: "Jorge", vip: true } }], { tenantId: t.id, userId: "u1" });
    expect(p.title).toBe("Cambiar VIP");
    expect(p.lines).toContainEqual(["Cliente", "Jorge"]);

    const first = await executeProposal(p.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(first.ok).toBe(true);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: c.id } })).vip).toBe(true);

    const again = await executeProposal(p.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error).toMatch(/ya se confirm/);
    expect(await prisma.auditLog.count({ where: { tenantId: t.id, action: "ai.action.confirmed" } })).toBe(1);
  });

  it("rechaza el token en otro negocio o con otro usuario, sin ejecutar", async () => {
    const a = await setup();
    const b = await setup();
    const [p] = await signProposals([{ tool: "set_client_vip", args: { clientName: "Jorge", vip: true } }], { tenantId: a.t.id, userId: "u1" });
    expect((await executeProposal(p.token, { tenantId: b.t.id, userId: "u1" }, b.ctx)).ok).toBe(false);
    expect((await executeProposal(p.token, { tenantId: a.t.id, userId: "otro" }, a.ctx)).ok).toBe(false);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: a.c.id } })).vip).toBe(false);
    expect((await prisma.client.findUniqueOrThrow({ where: { id: b.c.id } })).vip).toBe(false);
  });

  it("rechaza tokens manipulados y acciones excluidas aunque estén firmadas", async () => {
    const { t, ctx } = await setup();
    const [p] = await signProposals([{ tool: "set_client_vip", args: { clientName: "Jorge", vip: true } }], { tenantId: t.id, userId: "u1" });
    const parts = p.token.split(".");
    const forged = [parts[0], Buffer.from(JSON.stringify({ t: t.id, u: "u1", tool: "set_client_block", args: { clientName: "Jorge", blocked: true }, n: "x" })).toString("base64url"), parts[2]].join(".");
    expect((await executeProposal(forged, { tenantId: t.id, userId: "u1" }, ctx)).ok).toBe(false);

    const wa = await signActionProposal({ t: t.id, u: "u1", tool: "send_whatsapp", args: { text: "hola" }, n: "n-wa" });
    const r = await executeProposal(wa, { tenantId: t.id, userId: "u1" }, ctx);
    expect(r.ok).toBe(false);
  });

  it("si la herramienta falla, devuelve el motivo y lo marca como fallido", async () => {
    const { t, ctx } = await setup();
    const [p] = await signProposals([{ tool: "set_client_vip", args: { clientName: "Nadie", vip: true } }], { tenantId: t.id, userId: "u1" });
    const r = await executeProposal(p.token, { tenantId: t.id, userId: "u1" }, ctx);
    expect(r.ok).toBe(false);
    expect(await prisma.auditLog.count({ where: { tenantId: t.id, action: "ai.action.failed" } })).toBe(1);
  });
});
