// El 632 pasa a ser el número principal de Recepzia (decisión de Alberto,
// 19/12/2026: era su número personal y el negocio de Wolf solo fue la prueba).
// Se crea el negocio «Recepzia» (slug `recepzia`), que hace de hub de la demo
// por sector, y se le MUEVEN las credenciales de WhatsApp desde el negocio que
// las tiene ahora. Nunca se muestran ni se registran las credenciales.
import { prisma } from "./db";
import { setSetting, invalidateSettingsSnapshot } from "./settings";
import { logAudit } from "./audit";
import { RECEPZIA_HUB_SLUG } from "./demo";

export { RECEPZIA_HUB_SLUG };
export const RECEPZIA_NUMBER_DIGITS = "632275202";

const digits = (s: string) => s.replace(/\D/g, "");

export interface AdoptPlan {
  ok: boolean;
  error?: string;
  /** Negocio que tiene hoy el número (solo slug y nombre). */
  from?: { slug: string; name: string };
  hubExists: boolean;
  applied: boolean;
}

/**
 * Busca el negocio que tiene el 632 (por `waDisplayPhone`, o el `fromSlug`
 * indicado) y, con `apply`, crea el hub «Recepzia» y le pasa el número.
 * Es idempotente: si el hub ya tiene el número, no hace nada.
 */
export async function adoptRecepziaNumber(opts: { apply: boolean; fromSlug?: string; actor?: string }): Promise<AdoptPlan> {
  const hub = await prisma.tenant.findUnique({ where: { slug: RECEPZIA_HUB_SLUG }, select: { id: true, waPhoneNumberId: true } });
  if (hub?.waPhoneNumberId) return { ok: true, hubExists: true, applied: false, error: "El negocio «recepzia» ya tiene un número conectado: no se cambia nada." };

  const candidates = opts.fromSlug
    ? await prisma.tenant.findMany({ where: { slug: opts.fromSlug, waPhoneNumberId: { not: null } } })
    : (await prisma.tenant.findMany({ where: { waPhoneNumberId: { not: null } } })).filter((t) => digits(t.waDisplayPhone).endsWith(RECEPZIA_NUMBER_DIGITS));
  if (candidates.length !== 1) {
    return {
      ok: false, hubExists: !!hub, applied: false,
      error: candidates.length
        ? `Hay ${candidates.length} negocios con ese número: indica cuál con --desde <slug>.`
        : opts.fromSlug
          ? `El negocio «${opts.fromSlug}» no existe o no tiene número conectado.`
          : "Ningún negocio tiene el 632 en «waDisplayPhone»: indica cuál con --desde <slug>.",
    };
  }
  const src = candidates[0];
  const plan: AdoptPlan = { ok: true, from: { slug: src.slug, name: src.name }, hubExists: !!hub, applied: false };
  if (!opts.apply) return plan;

  const wa = {
    waPhoneNumberId: src.waPhoneNumberId,
    waDisplayPhone: src.waDisplayPhone,
    waAccessToken: src.waAccessToken,
    waAppSecret: src.waAppSecret,
    waVerifyToken: src.waVerifyToken,
    waConnected: src.waConnected,
    waDriver: src.waDriver,
  };
  const hubId = await prisma.$transaction(async (tx) => {
    // waPhoneNumberId es único: primero se libera en el negocio de origen.
    await tx.tenant.update({
      where: { id: src.id },
      data: { waPhoneNumberId: null, waDisplayPhone: "", waAccessToken: "", waAppSecret: "", waVerifyToken: "", waConnected: false },
    });
    const hubData = { ...wa, status: "active", mrrCents: 0, setupFeeBilled: true };
    const h = hub
      ? await tx.tenant.update({ where: { id: hub.id }, data: hubData })
      : await tx.tenant.create({
          data: {
            ...hubData, slug: RECEPZIA_HUB_SLUG, name: "Recepzia", vertical: "otro", botName: "Recepzia",
            tagline: "La recepcionista por WhatsApp para negocios con cita",
            reminderHours: "[]", waitlistEnabled: false, reviewEnabled: false, digestEnabled: false, weeklyReportEnabled: false,
          },
        });
    return h.id;
  });
  await setSetting("demo.hubTenant", RECEPZIA_HUB_SLUG, opts.actor || "script");
  invalidateSettingsSnapshot();
  const summary = `Número de WhatsApp pasado de «${src.slug}» al negocio «${RECEPZIA_HUB_SLUG}» (hub de la demo por sector)`;
  await logAudit({ tenantId: hubId, actor: opts.actor || "script", action: "tenant.wa_moved", entity: "tenant", entityId: hubId, summary });
  await logAudit({ tenantId: src.id, actor: opts.actor || "script", action: "tenant.wa_moved", entity: "tenant", entityId: src.id, summary });
  return { ...plan, applied: true };
}
