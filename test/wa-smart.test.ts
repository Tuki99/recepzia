import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/db";
import { getOrCreateConversation } from "@/lib/wa/send";
import { sendWaSmart, inFreeWindow } from "@/lib/wa/smart";
import { extractIncomingText } from "@/lib/wa/parseIncoming";

const PHONE = "+34600720001";

async function mkTenant(templates: Record<string, string> = {}) {
  return prisma.tenant.create({ data: { slug: "sm-" + Math.random().toString(36).slice(2), name: "Barbería Plantillas", templates: JSON.stringify(templates) } });
}
const lastOut = (tenantId: string) => prisma.waMessage.findFirst({ where: { tenantId, direction: "out" }, orderBy: { createdAt: "desc" } });

beforeEach(async () => {
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "sm-" } } });
});

describe("envío con plantilla fuera de la ventana de 24 h", () => {
  it("cliente que no ha escrito: usa la plantilla aprobada con sus variables", async () => {
    const t = await mkTenant({ reminder: "recordatorio_cita" });
    const via = await sendWaSmart(t.id, PHONE, "Te recordamos tu cita…", { key: "reminder", params: ["Luis", "Corte", "Ana", "el lunes 23 a las 10:00", t.name] });
    expect(via).toBe("template");
    const m = await lastOut(t.id);
    expect(m?.kind).toBe("template");
    expect(JSON.parse(m?.meta || "{}").templateName).toBe("recordatorio_cita");
    expect(m?.body).toBe("Te recordamos tu cita…");
  });

  it("cliente que escribió hace poco: texto libre, sin gastar plantilla", async () => {
    const t = await mkTenant({ reminder: "recordatorio_cita" });
    const conv = await getOrCreateConversation(t.id, PHONE);
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola", createdAt: new Date(Date.now() - 2 * 3600_000) } });
    expect(await inFreeWindow(t.id, PHONE)).toBe(true);
    const via = await sendWaSmart(t.id, PHONE, "Te recordamos tu cita…", { key: "reminder", params: ["Luis"] }, { kind: "system" });
    expect(via).toBe("text");
    expect((await lastOut(t.id))?.kind).toBe("system");
  });

  it("ventana caducada (más de 24 h): vuelve a usar la plantilla", async () => {
    const t = await mkTenant({ change: "cambio_cita" });
    const conv = await getOrCreateConversation(t.id, PHONE);
    await prisma.waMessage.create({ data: { tenantId: t.id, conversationId: conv.id, direction: "in", body: "hola", createdAt: new Date(Date.now() - 30 * 3600_000) } });
    expect(await sendWaSmart(t.id, PHONE, "Cambiamos tu cita", { key: "change", params: ["Luis", "Corte", "el martes", t.name] })).toBe("template");
  });

  it("sin plantilla configurada: texto libre (lo intentará igualmente)", async () => {
    const t = await mkTenant();
    expect(await sendWaSmart(t.id, PHONE, "Aviso", { key: "delay", params: [] })).toBe("text");
  });
});

describe("botones de plantilla", () => {
  it("«Confirmo» y «No puedo ir» llegan a Ruby como frases claras", () => {
    expect(extractIncomingText({ from: "34600720001", type: "button", button: { text: "Confirmo", payload: "Confirmo" } })).toBe("Sí, confirmo mi cita");
    expect(extractIncomingText({ from: "34600720001", type: "button", button: { text: "No puedo ir" } })).toBe("No puedo ir, cancela mi cita");
    expect(extractIncomingText({ from: "34600720001", type: "button", button: { text: "Otra cosa" } })).toBe("Otra cosa");
    expect(extractIncomingText({ from: "34600720001", type: "button", button: {} })).toBeNull();
  });
});
