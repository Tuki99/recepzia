import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { hashPassword } from "./auth";
import type { TenantDb } from "./tenant-db";
import {
  barberSchema,
  staffLoginSchema,
  weekScheduleSchema,
  scheduleExceptionSchema,
} from "./validation";

export type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

function devDetail(e: unknown): string {
  return process.env.NODE_ENV !== "production" ? ` (${String(e)})` : "";
}

/**
 * Alta de profesional, con acceso opcional elegido por el dueño. El
 * identificador se guarda en la columna histórica `User.email`: puede ser un
 * usuario corto o un email, y ambos funcionan al iniciar sesión.
 * Barber + User se crean en la MISMA transacción: si el usuario ya existe, no
 * queda un perfil huérfano sin login.
 *
 * User.email es ÚNICO GLOBAL (no por tenant, prisma/schema.prisma) — un
 * pre-check con el cliente `prisma` BASE (no `db`/tenantDb, que solo vería
 * usuarios del tenant actual) da un error rápido y claro sin gastar el hash
 * bcrypt; el catch de P2002 sigue siendo la defensa REAL contra la carrera
 * entre el pre-check y el create (dos altas casi simultáneas con el mismo
 * email, o el email ya existe en otro tenant).
 */
export async function createBarberCore(
  db: TenantDb,
  tenantId: string,
  input: { barber: unknown; login?: { username: string; password: string } }
): Promise<Result<{ id: string; barberName: string; hadLogin: boolean }>> {
  const bParsed = barberSchema.safeParse(input.barber);
  if (!bParsed.success) return { ok: false, error: bParsed.error.issues[0]?.message || "Datos no válidos" };

  let login: { username: string; passwordHash: string } | null = null;
  if (input.login) {
    const parsed = staffLoginSchema.safeParse(input.login);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos de acceso no válidos" };
    const existing = await prisma.user.findUnique({ where: { email: parsed.data.username } });
    if (existing) return { ok: false, error: "Ya existe un usuario con ese nombre de acceso" };
    // Hash FUERA de la transacción: es CPU-bound (bcrypt), no bloquear la
    // conexión de BD en un servidor compartido con otros proyectos.
    const passwordHash = await hashPassword(parsed.data.password);
    login = { username: parsed.data.username, passwordHash };
  }

  try {
    const count = await db.barber.count();
    const barber = await db.$transaction(async (tx) => {
      const b = await tx.barber.create({ data: { tenantId, ...bParsed.data, sortOrder: count } });
      if (login) {
        await tx.user.create({
          data: { tenantId, barberId: b.id, email: login.username, passwordHash: login.passwordHash, name: b.name, role: "barber" },
        });
      }
      return b;
    });
    return {
      ok: true,
      id: barber.id,
      barberName: barber.name,
      hadLogin: !!login,
    };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Ya existe un usuario con ese email" };
    }
    return { ok: false, error: "No se pudo dar de alta al profesional. Inténtalo de nuevo." + devDetail(e) };
  }
}

/** Crea el acceso elegido por el dueño para una ficha ya existente. El `db`
 * acota siempre la ficha al tenant que la solicita. */
export async function createBarberLoginCore(
  db: TenantDb,
  tenantId: string,
  barberId: string,
  input: { username: unknown; password: unknown }
): Promise<Result<{ username: string }>> {
  const parsed = staffLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos de acceso no válidos" };

  const barber = await db.barber.findFirst({ where: { id: barberId }, select: { id: true, name: true, active: true } });
  if (!barber) return { ok: false, error: "Profesional no encontrado" };
  if (!barber.active) return { ok: false, error: "Activa primero al profesional para darle acceso" };

  const [existingByBarber, existingByEmail] = await Promise.all([
    prisma.user.findUnique({ where: { barberId } }),
    prisma.user.findUnique({ where: { email: parsed.data.username } }),
  ]);
  if (existingByBarber) return { ok: false, error: "Este profesional ya tiene acceso al panel" };
  if (existingByEmail) return { ok: false, error: "Ya existe un usuario con ese nombre de acceso" };

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    await prisma.user.create({
      data: {
        tenantId,
        barberId: barber.id,
        email: parsed.data.username,
        passwordHash,
        name: barber.name,
        role: "barber",
      },
    });
    return { ok: true, username: parsed.data.username };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Este profesional ya tiene acceso o ese usuario ya está en uso" };
    }
    return { ok: false, error: "No se pudo crear el acceso. Inténtalo de nuevo." + devDetail(e) };
  }
}

/** Edita las credenciales de un profesional. Requiere una contraseña nueva y
 * revoca sus sesiones para que el cambio tenga efecto inmediato. */
export async function updateBarberLoginCore(
  db: TenantDb,
  tenantId: string,
  barberId: string,
  input: { username: unknown; password: unknown }
): Promise<Result<{ username: string }>> {
  const parsed = staffLoginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos de acceso no válidos" };
  const barber = await db.barber.findFirst({ where: { id: barberId }, select: { id: true } });
  if (!barber) return { ok: false, error: "Profesional no encontrado" };

  const user = await prisma.user.findFirst({ where: { barberId, tenantId } });
  if (!user) return { ok: false, error: "Este profesional no tiene acceso al panel" };
  const duplicate = await prisma.user.findUnique({ where: { email: parsed.data.username } });
  if (duplicate && duplicate.id !== user.id) return { ok: false, error: "Ya existe un usuario con ese nombre de acceso" };

  const passwordHash = await hashPassword(parsed.data.password);
  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        email: parsed.data.username,
        passwordHash,
        failedAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    });
    return { ok: true, username: parsed.data.username };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "Ya existe un usuario con ese nombre de acceso" };
    }
    return { ok: false, error: "No se pudieron actualizar las credenciales. Inténtalo de nuevo." + devDetail(e) };
  }
}

export async function updateBarberCore(db: TenantDb, barberId: string, input: unknown): Promise<Result> {
  const parsed = barberSchema.partial().safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos no válidos" };
  await db.barber.updateMany({ where: { id: barberId }, data: parsed.data });
  return { ok: true };
}

export async function toggleBarberActiveCore(db: TenantDb, barberId: string): Promise<Result<{ barberName: string; nowActive: boolean }>> {
  const b = await db.barber.findFirst({ where: { id: barberId } });
  if (!b) return { ok: false, error: "Profesional no encontrado" };
  const nowActive = !b.active;
  await db.barber.updateMany({ where: { id: barberId }, data: { active: nowActive } });
  // El login del profesional sigue el estado de su ficha: al desactivarlo se
  // desactiva su usuario Y se revocan sus sesiones vivas (tokenVersion).
  await prisma.user.updateMany({
    where: { barberId },
    data: { active: nowActive, tokenVersion: { increment: 1 } },
  });
  return { ok: true, barberName: b.name, nowActive };
}

/** Reemplaza COMPLETO el conjunto de servicios que ofrece un barbero. */
export async function setBarberServicesCore(db: TenantDb, barberId: string, serviceIds: string[]): Promise<Result<{ barberName: string; count: number }>> {
  const barber = await db.barber.findFirst({ where: { id: barberId } });
  if (!barber) return { ok: false, error: "Profesional no encontrado" };
  if (!Array.isArray(serviceIds) || serviceIds.some((id) => typeof id !== "string" || id.length === 0 || id.length > 191)) {
    return { ok: false, error: "Servicios no válidos" };
  }
  const ids = Array.from(new Set(serviceIds)).slice(0, 50);

  // BarberService no tiene tenantId propio. Antes un ID de Service de otro
  // tenant pasaba directo al join, creando una relación híbrida y dejando que
  // includes posteriores expusieran ese servicio. Verificar TODAS las FK con
  // el cliente acotado antes de borrar el conjunto existente.
  if (ids.length) {
    const localServices = await db.service.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (localServices.length !== ids.length) {
      return { ok: false, error: "Uno o más servicios no pertenecen a este negocio" };
    }
  }

  await db.$transaction(async (tx) => {
    await tx.barberService.deleteMany({ where: { barberId } });
    if (ids.length) await tx.barberService.createMany({ data: ids.map((serviceId) => ({ barberId, serviceId })) });
  });
  return { ok: true, barberName: barber.name, count: ids.length };
}

/** Reemplaza COMPLETO el horario semanal de un barbero (soporta franjas
 * partidas por día, p.ej. mañana+tarde con pausa de comida). Guardar siempre
 * sustituye el horario entero: evita filas huérfanas/duplicadas sin
 * necesitar un @@unique([barberId,weekday]) que el schema no tiene. */
export async function setBarberScheduleCore(db: TenantDb, tenantId: string, barberId: string, week: unknown): Promise<Result<{ barberName: string }>> {
  const parsed = weekScheduleSchema.safeParse(week);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos no válidos" };
  const barber = await db.barber.findFirst({ where: { id: barberId } });
  if (!barber) return { ok: false, error: "Profesional no encontrado" };

  const rows = parsed.data.flatMap((d) =>
    d.ranges.map((r) => ({ tenantId, barberId, weekday: d.weekday, startMin: r.startMin, endMin: r.endMin }))
  );

  await db.$transaction(async (tx) => {
    await tx.schedule.deleteMany({ where: { barberId } });
    if (rows.length) await tx.schedule.createMany({ data: rows });
  });
  return { ok: true, barberName: barber.name };
}

export async function upsertScheduleExceptionCore(
  db: TenantDb,
  tenantId: string,
  barberId: string | null,
  input: unknown
): Promise<Result<{ id: string }>> {
  const parsed = scheduleExceptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || "Datos no válidos" };
  // Igual que Service, la FK opcional barberId no transporta tenantId: no
  // puede apuntar a un profesional de otro negocio aunque el create sí lleve
  // el tenant de la sesión.
  if (barberId) {
    const barber = await db.barber.findFirst({ where: { id: barberId }, select: { id: true } });
    if (!barber) return { ok: false, error: "Profesional no encontrado" };
  }
  const d = parsed.data;
  const ex = await db.scheduleException.create({
    data: {
      tenantId,
      barberId,
      date: new Date(`${d.date}T00:00:00`),
      type: d.type,
      startMin: d.type === "custom" ? d.startMin ?? null : null,
      endMin: d.type === "custom" ? d.endMin ?? null : null,
      note: d.note ?? "",
    },
  });
  return { ok: true, id: ex.id };
}

export async function removeScheduleExceptionCore(db: TenantDb, id: string): Promise<Result> {
  await db.scheduleException.deleteMany({ where: { id } });
  return { ok: true };
}
