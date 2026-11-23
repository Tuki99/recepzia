import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/db";

vi.mock("@/lib/email", () => ({
  sendMail: vi.fn(async () => ({ ok: true, messageId: "test" })),
}));

import { sendMail } from "@/lib/email";
import { runHealthChecks } from "@/lib/health";

describe("vigilante de salud", () => {
  beforeEach(async () => {
    await prisma.auditLog.deleteMany({ where: { action: { in: ["backup.done", "alert.backup", "alert.disk"] } } });
    vi.mocked(sendMail).mockClear();
  });

  it("avisa si no hay backup reciente y registra la alerta", async () => {
    const res = await runHealthChecks();
    expect(res.alerts).toContain("backup");
    // Solo el aviso de backups (el de disco depende de la máquina donde corre el test).
    expect(vi.mocked(sendMail).mock.calls.filter(([m]) => String(m.subject).includes("backup")).length).toBe(1);
    const marker = await prisma.auditLog.findFirst({ where: { action: "alert.backup" } });
    expect(marker).not.toBeNull();
  });

  it("no repite el aviso dentro de 24h (anti-spam)", async () => {
    await runHealthChecks();
    vi.mocked(sendMail).mockClear();
    const res = await runHealthChecks();
    expect(res.alerts).not.toContain("backup");
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("calla si el backup es fresco", async () => {
    await prisma.auditLog.create({
      data: { tenantId: null, actor: "cron", action: "backup.done", entity: "backup", entityId: "db", summary: "test" },
    });
    const res = await runHealthChecks();
    expect(res.alerts).not.toContain("backup");
  });
});
