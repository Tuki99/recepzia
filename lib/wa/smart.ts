import "server-only";
import { prisma } from "../db";
import { sendWa, sendWaTemplate } from "./send";
import { parseTemplates } from "../tenant";

/** Margen bajo las 24 h que da Meta para escribir texto libre tras el último mensaje del cliente. */
const FREE_WINDOW_MS = 23.5 * 3600_000;

/** ¿Ha escrito este cliente en las últimas ~24 h? Entonces se le puede mandar texto libre. */
export async function inFreeWindow(tenantId: string, phone: string, now = new Date()): Promise<boolean> {
  const lastIn = await prisma.waMessage.findFirst({
    where: { tenantId, direction: "in", conversation: { phone } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return !!lastIn && now.getTime() - lastIn.createdAt.getTime() < FREE_WINDOW_MS;
}

/**
 * Envío que llega aunque el cliente no haya escrito en días: dentro de la
 * ventana de 24 h, texto libre; fuera, la plantilla aprobada de esa barbería
 * (si la tiene configurada en su ficha). Sin plantilla, se intenta el texto
 * libre igualmente (Meta lo rechazará con 131047 y el llamador lo registra).
 */
export async function sendWaSmart(
  tenantId: string,
  phone: string,
  text: string,
  template: { key: string; params: string[] },
  opts: { kind?: string; clientId?: string | null; meta?: Record<string, unknown> } = {}
): Promise<"text" | "template"> {
  const row = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { templates: true } });
  const name = parseTemplates(row?.templates ?? "{}")[template.key];
  if (name && !(await inFreeWindow(tenantId, phone))) {
    // Las variables de plantilla no admiten saltos de línea ni tabuladores.
    const params = template.params.map((p) => p.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim() || "-");
    await sendWaTemplate(tenantId, phone, name, params, text, { clientId: opts.clientId, meta: opts.meta });
    return "template";
  }
  await sendWa(tenantId, phone, text, opts);
  return "text";
}
