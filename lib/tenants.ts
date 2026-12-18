// Ruby — alta completa de una barbería nueva (el corazón del wizard de /admin).
// Crea en UNA transacción: tenant, servicios, equipo con horarios, y el usuario
// dueño con contraseña generada que se devuelve UNA sola vez (nunca se
// persiste en claro ni se loguea).
import "server-only";
import { trialEndFrom } from "./trial";
import { dayBoundsTz } from "./dates";
import crypto from "node:crypto";
import { prisma } from "./db";
import { hashPassword } from "./auth";
import { logAudit } from "./audit";
import { VERTICALS, assistantNameFor } from "./vertical";
import { generatePassword } from "./users";

export interface NewTenantInput {
  name: string;
  vertical?: string;
  city?: string;
  address?: string;
  phone?: string;
  services: { name: string; durationMin: number; priceEur: number }[];
  barbers: {
    name: string;
    serviceNames: string[]; // nombres de la lista de services
    week: { weekday: number; startMin: number; endMin: number }[]; // franja por día laborable
  }[];
  owner: { name: string; email: string };
}

export interface NewTenantResult {
  ok: true;
  tenantId: string;
  slug: string;
  ownerEmail: string;
  generatedPassword: string; // SOLO en esta respuesta
}
export type NewTenantError = { ok: false; error: string };

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 40) || "barberia";
}

// generatePassword vive ahora en lib/users.ts (única fuente, también para /admin/users)

export async function createTenantFull(input: NewTenantInput): Promise<NewTenantResult | NewTenantError> {
  const name = (input.name || "").trim().slice(0, 60);
  if (name.length < 2) return { ok: false, error: "El nombre del negocio es demasiado corto" };
  const email = (input.owner.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Email del dueño no válido" };
  const ownerName = (input.owner.name || "").trim().slice(0, 60) || name;
  if (!input.services.length) return { ok: false, error: "Añade al menos un servicio" };
  if (!input.barbers.length) return { ok: false, error: "Añade al menos un profesional" };

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) return { ok: false, error: `Ya existe un usuario con el email ${email}` };

  // Slug único (sufijo numérico si colisiona)
  const base = slugify(name);
  let slug = base;
  for (let i = 2; await prisma.tenant.findUnique({ where: { slug } }); i++) slug = `${base}-${i}`;

  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  const vertical = input.vertical && input.vertical in VERTICALS ? input.vertical : "barberia";
  const tenantId = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name,
        slug,
        city: (input.city || "").trim().slice(0, 60),
        address: (input.address || "").trim().slice(0, 120),
        phone: (input.phone || "").trim().slice(0, 24),
        status: "trial",
        trialEndsAt: trialEndFrom(),
        vertical,
        // Asistente por defecto del sector (Gala, Dana…); el dueño lo puede cambiar.
        botName: assistantNameFor(vertical),
        plan: "ruby",
        mrrCents: 4900,
        waVerifyToken: "ruby-verify-" + crypto.randomBytes(8).toString("hex"),
        reminderHours: "[24]",
      },
    });

    const serviceByName = new Map<string, string>();
    for (const [i, s] of input.services.entries()) {
      const svc = await tx.service.create({
        data: {
          tenantId: tenant.id,
          name: s.name.trim().slice(0, 60),
          durationMin: Math.max(5, Math.min(240, Math.trunc(s.durationMin) || 30)),
          priceCents: Math.max(0, Math.round(s.priceEur * 100)),
          sortOrder: i,
        },
      });
      serviceByName.set(svc.name.toLowerCase(), svc.id);
    }

    for (const [i, b] of input.barbers.entries()) {
      const barber = await tx.barber.create({
        data: { tenantId: tenant.id, name: b.name.trim().slice(0, 60), title: VERTICALS[tenant.vertical]?.staffTitleDefault || "Profesional", sortOrder: i, hue: (i * 87) % 360 },
      });
      const serviceIds = b.serviceNames
        .map((n) => serviceByName.get(n.trim().toLowerCase()))
        .filter((x): x is string => !!x);
      // Sin selección explícita → hace todos los servicios
      const finalIds = serviceIds.length ? serviceIds : [...serviceByName.values()];
      await tx.barberService.createMany({ data: finalIds.map((serviceId) => ({ barberId: barber.id, serviceId })) });
      const week = (b.week || []).filter((w) => w.weekday >= 0 && w.weekday <= 6 && w.endMin > w.startMin);
      if (week.length) {
        await tx.schedule.createMany({
          data: week.map((w) => ({ tenantId: tenant.id, barberId: barber.id, weekday: w.weekday, startMin: w.startMin, endMin: w.endMin })),
        });
      }
    }

    await tx.user.create({
      data: { email, passwordHash, name: ownerName, role: "owner", tenantId: tenant.id },
    });

    return tenant.id;
  });

  await logAudit({ tenantId, actor: "admin", action: "tenant.created", entity: "tenant", entityId: tenantId, summary: `Alta de ${name} (${slug}) · owner ${email}` });
  return { ok: true, tenantId, slug, ownerEmail: email, generatedPassword: password };
}

// ---------- Edición y baja de tenants (panel admin, fase R3) ----------

export interface TenantPatch {
  name?: string;
  city?: string;
  plan?: string;
  mrrCents?: number;
  status?: string;
  botDailyLimit?: number | null;
  templates?: string; // JSON {offer,digest,reminder,review}
  /** YYYY-MM-DD (fin del día, hora de Madrid) o null para quitarla. */
  trialEndsAt?: string | null;
}

const PLANS = new Set(["ruby", "ruby_pro"]);
const STATUSES = new Set(["active", "trial", "paused", "churned"]);

export async function updateTenantAdminCore(tenantId: string, patch: TenantPatch, actor: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  if (!t) return { ok: false, error: "Barbería no encontrada" };
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    if (patch.name.trim().length < 2) return { ok: false, error: "Nombre demasiado corto" };
    data.name = patch.name.trim();
  }
  if (patch.city !== undefined) data.city = patch.city.trim();
  if (patch.plan !== undefined) {
    if (!PLANS.has(patch.plan)) return { ok: false, error: "Plan no válido" };
    data.plan = patch.plan;
  }
  if (patch.mrrCents !== undefined) {
    if (!Number.isInteger(patch.mrrCents) || patch.mrrCents < 0 || patch.mrrCents > 10_000_00) return { ok: false, error: "Precio fuera de rango" };
    data.mrrCents = patch.mrrCents;
  }
  if (patch.status !== undefined) {
    if (!STATUSES.has(patch.status)) return { ok: false, error: "Estado no válido" };
    data.status = patch.status;
  }
  if (patch.botDailyLimit !== undefined) {
    if (patch.botDailyLimit !== null && (!Number.isInteger(patch.botDailyLimit) || patch.botDailyLimit < 0 || patch.botDailyLimit > 100000)) {
      return { ok: false, error: "Límite fuera de rango" };
    }
    data.botDailyLimit = patch.botDailyLimit;
  }
  if (patch.templates !== undefined) {
    try {
      const parsed = JSON.parse(patch.templates || "{}");
      if (typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("no-obj");
      data.templates = JSON.stringify(parsed);
    } catch {
      return { ok: false, error: "Plantillas: JSON no válido" };
    }
  }
  if (patch.trialEndsAt !== undefined) {
    if (patch.trialEndsAt === null || patch.trialEndsAt === "") {
      data.trialEndsAt = null;
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(patch.trialEndsAt)) return { ok: false, error: "Fecha de fin de prueba no válida" };
      data.trialEndsAt = new Date(dayBoundsTz(patch.trialEndsAt, "Europe/Madrid").end.getTime() - 1);
    }
    data.trialNotified = false; // nueva fecha: volver a avisar cuando venza
  }
  if (Object.keys(data).length === 0) return { ok: true };
  await prisma.tenant.update({ where: { id: tenantId }, data });
  await logAudit({ tenantId, actor, action: "tenant.updated", entity: "tenant", entityId: tenantId, summary: `Tenant ${t.slug} actualizado (${Object.keys(data).join(", ")})` }).catch(() => {});
  return { ok: true };
}

/** Borrado COMPLETO e irreversible de un tenant y todos sus datos (orden FK). */
export async function deleteTenantCore(tenantId: string, confirmSlug: string, actor: string): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true, name: true } });
  if (!t) return { ok: false, error: "Barbería no encontrada" };
  if (confirmSlug !== t.slug) return { ok: false, error: "El identificador tecleado no coincide" };
  await prisma.$transaction(async (tx) => {
    await tx.waMessage.deleteMany({ where: { tenantId } });
    await tx.waConversation.deleteMany({ where: { tenantId } });
    await tx.waitlist.deleteMany({ where: { tenantId } });
    await tx.booking.deleteMany({ where: { tenantId } });
    await tx.scheduleException.deleteMany({ where: { tenantId } });
    await tx.schedule.deleteMany({ where: { tenantId } });
    await tx.barberService.deleteMany({ where: { barber: { tenantId } } });
    await tx.user.deleteMany({ where: { tenantId } });
    await tx.barber.deleteMany({ where: { tenantId } });
    await tx.client.deleteMany({ where: { tenantId } });
    await tx.service.deleteMany({ where: { tenantId } });
    await tx.botDailyUsage.deleteMany({ where: { tenantId } });
    await tx.auditLog.deleteMany({ where: { tenantId } });
    await tx.tenant.delete({ where: { id: tenantId } });
  });
  await logAudit({ tenantId: null, actor, action: "tenant.deleted", entity: "tenant", entityId: tenantId, summary: `Tenant ${t.slug} (${t.name}) BORRADO definitivamente` }).catch(() => {});
  return { ok: true, slug: t.slug };
}
