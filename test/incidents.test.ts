import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { prisma } from "@/lib/db";

vi.mock("@/lib/email", () => ({ sendMail: vi.fn(async () => ({ ok: true, messageId: "test" })) }));

import { sendMail } from "@/lib/email";
import { runHealthChecks } from "@/lib/health";
import { recordIncident, explainMetaCode, metaCodeFrom } from "@/lib/incidents";

let tenantId = "";

async function cleanup() {
  await prisma.auditLog.deleteMany({ where: { OR: [{ action: { startsWith: "incident." } }, { action: { startsWith: "alert.wa." } }, { action: { startsWith: "alert.aibudget." } }, { action: { startsWith: "alert.aierror." } }] } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "inc-" } } });
}

beforeEach(async () => {
  await cleanup();
  vi.mocked(sendMail).mockClear();
  const t = await prisma.tenant.create({ data: { slug: "inc-" + Math.random().toString(36).slice(2), name: "Barbería Avisos" } });
  tenantId = t.id;
});
afterEach(cleanup);

describe("incidencias", () => {
  it("explica los códigos de Meta en castellano", () => {
    expect(explainMetaCode(131047)).toContain("24 h");
    expect(explainMetaCode("190")).toContain("token");
    expect(metaCodeFrom(new Error('Meta WhatsApp send failed (400): {"error":{"code":131047}}'))).toBe("131047");
    expect(metaCodeFrom(new Error("timeout"))).toBeNull();
  });

  it("no repite la misma incidencia dentro de la ventana anti-duplicados", async () => {
    await recordIncident(tenantId, "ai_error", "fallo 1", 30);
    await recordIncident(tenantId, "ai_error", "fallo 2", 30);
    expect(await prisma.auditLog.count({ where: { tenantId, action: "incident.ai_error" } })).toBe(1);
  });

  it("3 WhatsApps sin entregar en 24 h: avisa una vez, con el nombre de la barbería", async () => {
    for (let i = 0; i < 3; i++) await recordIncident(tenantId, "wa_undelivered", `WhatsApp no entregado: ${explainMetaCode(131047)}`);
    const res = await runHealthChecks();
    expect(res.alerts).toContain(`wa.${tenantId}`);
    const call = vi.mocked(sendMail).mock.calls.find(([arg]) => String(arg.subject).includes("Barbería Avisos"));
    expect(call?.[0].text).toContain("3 WhatsApps no han llegado");
    const again = await runHealthChecks();
    expect(again.alerts).not.toContain(`wa.${tenantId}`);
  });

  it("2 fallos sueltos no son motivo de aviso", async () => {
    await recordIncident(tenantId, "wa_failed", "x");
    await recordIncident(tenantId, "wa_failed", "y");
    const res = await runHealthChecks();
    expect(res.alerts).not.toContain(`wa.${tenantId}`);
  });

  it("límite de IA agotado: avisa a la primera", async () => {
    await recordIncident(tenantId, "ai_budget", "Se agotó el límite diario de IA (200 respuestas).");
    const res = await runHealthChecks();
    expect(res.alerts).toContain(`aibudget.${tenantId}`);
  });
});
