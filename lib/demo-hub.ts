// Negocio que tiene conectado el número de la demo (el «hub»): recibe los
// mensajes del 632 y los reparte entre los negocios ficticios de cada sector
// (lib/bot/demo-router.ts). Se elige en Ajustes del admin («demo.hubTenant»,
// o la variable RECEPZIA_DEMO_HUB) con su slug. Vacío = demo por sector apagada
// y el número funciona como cualquier negocio.
import { prisma } from "./db";
import { getSetting } from "./settings";
import { isDemoSlug, demoSlugFor, type DemoSector } from "./demo";

export async function demoHubSlug(): Promise<string> {
  return (await getSetting("demo.hubTenant", "")).trim();
}

/** ¿Este negocio es el que tiene el número de la demo? */
export async function isDemoHub(slug: string): Promise<boolean> {
  const hub = await demoHubSlug();
  return !!hub && slug === hub && !isDemoSlug(slug);
}

/** id del hub, o null si la demo por sector está apagada o el slug no existe. */
export async function demoHubId(): Promise<string | null> {
  const slug = await demoHubSlug();
  if (!slug) return null;
  const t = await prisma.tenant.findUnique({ where: { slug }, select: { id: true } }).catch(() => null);
  return t?.id ?? null;
}

/** Negocio ficticio de un sector (null si aún no se ha creado con el script). */
export async function demoTenantFor(sector: DemoSector) {
  return prisma.tenant.findUnique({ where: { slug: demoSlugFor(sector) }, select: { id: true, name: true, status: true } });
}

/**
 * Credenciales de WhatsApp con las que envía un negocio. Los negocios ficticios
 * de la demo no tienen número propio: envían con el del hub, así que el cliente
 * recibe todo desde el mismo 632. Cualquier otro negocio usa SOLO las suyas.
 */
export async function waCredsFor(tenantId: string): Promise<{ waAccessToken: string; waPhoneNumberId: string | null }> {
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { waAccessToken: true, waPhoneNumberId: true, slug: true } });
  if (!t) return { waAccessToken: "", waPhoneNumberId: null };
  if (t.waAccessToken && t.waPhoneNumberId) return t;
  if (isDemoSlug(t.slug)) {
    const hubSlug = await demoHubSlug();
    if (hubSlug) {
      const hub = await prisma.tenant.findUnique({ where: { slug: hubSlug }, select: { waAccessToken: true, waPhoneNumberId: true } });
      if (hub) return hub;
    }
  }
  return t;
}
