// Incidencias del día a día que antes solo quedaban en el log del servidor:
// WhatsApps que no salen o no se entregan, errores de la IA y presupuesto de
// IA agotado. Se guardan en AuditLog («incident.<tipo>») para que el vigilante
// de salud avise por Telegram/correo si se repiten, y para verlas en el admin.
import { prisma } from "./db";

export type IncidentKind = "wa_failed" | "wa_undelivered" | "ai_error" | "ai_budget";

/** Códigos de Meta más comunes, explicados para quien lee el aviso. */
export function explainMetaCode(code: number | string | undefined | null): string {
  switch (String(code ?? "")) {
    case "131047": return "fuera de la ventana de 24 h (hace falta plantilla aprobada)";
    case "131026": return "el número no tiene WhatsApp o no acepta mensajes";
    case "131049": return "Meta lo frenó para no saturar al cliente";
    case "131051": return "tipo de mensaje no admitido";
    case "132000": case "132001": return "la plantilla no existe o sus variables no cuadran";
    case "190": return "el token de acceso de Meta ha caducado";
    case "131056": return "demasiados mensajes seguidos al mismo número";
    default: return code ? `código ${code}` : "sin código";
  }
}

/** Extrae el código de error de Meta del texto de una excepción de envío. */
export function metaCodeFrom(err: unknown): string | null {
  const s = err instanceof Error ? err.message : String(err);
  const m = s.match(/"code"\s*:\s*(\d+)/);
  return m ? m[1] : null;
}

/**
 * Registra una incidencia. Con `dedupeMinutes`, no repite la misma (tipo +
 * barbería) dentro de esa ventana: evita llenar la tabla si algo falla en bucle.
 * Nunca lanza: registrar un fallo no debe provocar otro.
 */
export async function recordIncident(tenantId: string | null, kind: IncidentKind, summary: string, dedupeMinutes = 0): Promise<void> {
  try {
    if (dedupeMinutes > 0) {
      const recent = await prisma.auditLog.findFirst({
        where: { tenantId, action: `incident.${kind}`, createdAt: { gte: new Date(Date.now() - dedupeMinutes * 60_000) } },
        select: { id: true },
      });
      if (recent) return;
    }
    await prisma.auditLog.create({
      data: { tenantId, actor: "sistema", action: `incident.${kind}`, entity: "incident", entityId: kind, summary: summary.slice(0, 180) },
    });
  } catch {
    /* el registro de incidencias es best-effort */
  }
}
