// Ruby — petición de reseña en Google tras una cita completada. Un mensaje
// corto con el enlace de la ficha del negocio, como mucho una vez cada
// REVIEW_COOLDOWN_DAYS por cliente, para que no se convierta en spam.
import "server-only";
import type { Tenant } from "@prisma/client";
import type { TenantDb } from "./tenant-db";
import { sendWa, sendWaTemplate } from "./wa/send";
import { parseTemplates } from "./tenant";
import { logAudit } from "./audit";
import { verticalOf } from "./vertical";

/** Minutos tras la hora de fin de la cita antes de pedir la reseña. */
export const REVIEW_DELAY_MIN = 90;
/** Citas terminadas hace más de esto ya no se tocan (al activar la función no se escribe a clientes de hace semanas). */
export const REVIEW_MAX_AGE_HOURS = 48;
/** Un mismo cliente no recibe otra petición hasta pasados estos días. */
export const REVIEW_COOLDOWN_DAYS = 90;

/** Acepta solo enlaces https (Google, Maps, g.page...). */
export function cleanReviewUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "";
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return null;
    return u.toString().slice(0, 300);
  } catch {
    return null;
  }
}

export function reviewMessage(firstName: string, shopName: string, url: string, emoji = "💈"): string {
  const hi = firstName ? `¡Gracias por venir, ${firstName}!` : "¡Gracias por venir!";
  return `${hi} ${emoji} Esperamos que te haya gustado. Si tienes un minuto, una reseña nos ayuda muchísimo:\n${url}\n\n⭐ ${shopName}`;
}

export async function runReviewRequests(db: TenantDb, tenant: Tenant, now = new Date()): Promise<number> {
  if (!tenant.reviewEnabled || !tenant.reviewUrl) return 0;
  const candidates = await db.booking.findMany({
    where: {
      status: "completed",
      reviewRequested: false,
      endAt: { lt: new Date(now.getTime() - REVIEW_DELAY_MIN * 60_000), gte: new Date(now.getTime() - REVIEW_MAX_AGE_HOURS * 3600_000) },
    },
    include: { client: true },
    orderBy: { endAt: "asc" },
    take: 100,
  });
  const tpl = parseTemplates(tenant.templates || "{}").review;
  const askedNow = new Set<string>();
  let sent = 0;

  for (const b of candidates) {
    // Reclamar la cita primero (CAS): ni dos ejecuciones del cron ni un fallo
    // de envío hacen que se pida dos veces por la misma cita.
    const claimed = await db.booking.updateMany({ where: { id: b.id, reviewRequested: false }, data: { reviewRequested: true } });
    if (claimed.count !== 1) continue;
    const c = b.client;
    if (c.blocked || c.waOptOutAt || askedNow.has(c.id)) continue;
    // Una sola petición de reseña por cliente: es plantilla de Marketing (la más cara)
    // y a quien ya se le pidió no se le vuelve a insistir.
    if (c.lastReviewAskAt) continue;
    askedNow.add(c.id);
    await db.client.updateMany({ where: { id: c.id }, data: { lastReviewAskAt: now } });

    const firstName = (c.name || "").trim().split(/\s+/)[0] || "";
    const text = reviewMessage(firstName, tenant.name, tenant.reviewUrl, verticalOf(tenant).emoji);
    try {
      if (tpl) await sendWaTemplate(tenant.id, c.phone, tpl, [firstName || "cliente", tenant.name, tenant.reviewUrl], text, { clientId: c.id, meta: { review: b.id } });
      else await sendWa(tenant.id, c.phone, text, { kind: "system", clientId: c.id, meta: { review: b.id } });
      sent++;
    } catch (e) {
      // Típico sin plantilla: el cliente no escribió en las últimas 24 h (131047).
      console.error(`reviews: fallo pidiendo reseña (booking ${b.id}, tenant ${tenant.id})`, e);
    }
  }
  if (sent) {
    await logAudit({ tenantId: tenant.id, actor: "Ruby", action: "review.requested", entity: "booking", summary: `Reseña pedida a ${sent} cliente(s)` }).catch(() => {});
  }
  return sent;
}
