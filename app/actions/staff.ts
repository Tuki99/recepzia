"use server";

import { revalidatePath } from "next/cache";
import { getTenantContextStrict } from "@/lib/ctx";
import { hasRole, tenantPerms } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import * as staff from "@/lib/staff";
import type { Role } from "@/lib/constants";

async function ownerCtx() {
  const ctx = await getTenantContextStrict();
  if (!hasRole(ctx.session.role as Role, "owner")) throw new Error("forbidden");
  return ctx;
}

/** Dueño/admin: cualquier horario. Barbero: el suyo, si «Cada uno gestiona su horario» está activo. */
async function scheduleCtx(barberId: string | null) {
  const ctx = await getTenantContextStrict();
  const role = ctx.session.role as Role;
  if (hasRole(role, "owner")) return ctx;
  if (role === "barber" && barberId && ctx.session.barberId === barberId && tenantPerms(ctx.tenant, role).canManageOwnSchedule) return ctx;
  throw new Error("forbidden");
}

export async function createBarber(input: { barber: unknown; login?: { username: string; password: string } }) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.createBarberCore(db, tenantId, input);
  if (res.ok) {
    await logAudit({
      tenantId, actor: session.email, action: "barber.created", entity: "barber", entityId: res.id,
      summary: `${res.barberName}${res.hadLogin ? " (con acceso al panel)" : ""}`,
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function createBarberLogin(barberId: string, input: { username: string; password: string }) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.createBarberLoginCore(db, tenantId, barberId, input);
  if (res.ok) {
    await logAudit({
      tenantId,
      actor: session.email,
      action: "barber.login_created",
      entity: "barber",
      entityId: barberId,
      summary: `Acceso al panel creado para ${res.username}`,
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function updateBarberLogin(barberId: string, input: { username: string; password: string }) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.updateBarberLoginCore(db, tenantId, barberId, input);
  if (res.ok) {
    await logAudit({
      tenantId,
      actor: session.email,
      action: "barber.login_updated",
      entity: "barber",
      entityId: barberId,
      summary: `Credenciales actualizadas para ${res.username}`,
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function updateBarber(barberId: string, input: unknown) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.updateBarberCore(db, barberId, input);
  if (res.ok) {
    await logAudit({ tenantId, actor: session.email, action: "barber.updated", entity: "barber", entityId: barberId, summary: "Datos actualizados" });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function toggleBarberActive(barberId: string) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.toggleBarberActiveCore(db, barberId);
  if (res.ok) {
    await logAudit({
      tenantId, actor: session.email, action: res.nowActive ? "barber.activated" : "barber.deactivated",
      entity: "barber", entityId: barberId, summary: res.barberName,
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function setBarberServices(barberId: string, serviceIds: string[]) {
  const { db, tenantId, session } = await ownerCtx();
  const res = await staff.setBarberServicesCore(db, barberId, serviceIds);
  if (res.ok) {
    await logAudit({
      tenantId, actor: session.email, action: "barber.services_updated", entity: "barber", entityId: barberId,
      summary: `${res.barberName}: ${res.count} servicio(s)`,
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function setBarberSchedule(barberId: string, week: unknown) {
  const { db, tenantId, session } = await scheduleCtx(barberId);
  const res = await staff.setBarberScheduleCore(db, tenantId, barberId, week);
  if (res.ok) {
    await logAudit({ tenantId, actor: session.email, action: "barber.schedule_updated", entity: "barber", entityId: barberId, summary: `${res.barberName}: horario actualizado` });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function upsertScheduleException(barberId: string | null, input: unknown) {
  const { db, tenantId, session } = await scheduleCtx(barberId);
  const res = await staff.upsertScheduleExceptionCore(db, tenantId, barberId, input);
  if (res.ok) {
    await logAudit({
      tenantId, actor: session.email, action: "schedule_exception.created", entity: "scheduleException", entityId: res.id,
      summary: barberId ? "Excepción de barbero" : "Excepción de toda la barbería",
    });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function removeScheduleException(id: string) {
  const base = await getTenantContextStrict();
  const ex = await base.db.scheduleException.findFirst({ where: { id }, select: { barberId: true } });
  if (!ex) return { ok: false, error: "Ya no existe" };
  const { db, tenantId, session } = await scheduleCtx(ex.barberId);
  const res = await staff.removeScheduleExceptionCore(db, id);
  if (res.ok) {
    await logAudit({ tenantId, actor: session.email, action: "schedule_exception.removed", entity: "scheduleException", entityId: id, summary: "Excepción eliminada" });
    revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  }
  return res;
}

export async function resetBarberLogin(barberId: string) {
  const { tenantId, session } = await ownerCtx();
  const { resetBarberPasswordCore } = await import("@/lib/users");
  const res = await resetBarberPasswordCore(tenantId, barberId, session.email);
  revalidatePath("/dashboard/staff");
    revalidatePath("/dashboard/mi-horario");
  return res;
}
