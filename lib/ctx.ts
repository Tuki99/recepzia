import "server-only";
import { redirect } from "next/navigation";
import { getValidSession, getActiveTenantId } from "./auth";
import { getTenant } from "./tenant";
import { tenantDb, type TenantDb } from "./tenant-db";
import { ROLE_ORDER, type Role } from "./constants";
import type { SessionClaims } from "./jwt";
import type { Tenant } from "@prisma/client";

export interface TenantContext {
  session: SessionClaims;
  tenantId: string;
  tenant: Tenant;
  db: TenantDb;
}

export async function requireUser(): Promise<SessionClaims> {
  const s = await getValidSession();
  if (!s) redirect("/login");
  return s;
}

/** Contexto de barbería para el dashboard: sesión + tenant + cliente aislado. */
export async function requireTenantContext(): Promise<TenantContext> {
  const session = await requireUser();
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) redirect(session.role === "admin" ? "/admin" : "/login");
  const tenant = await getTenant(tenantId);
  if (!tenant) redirect(session.role === "admin" ? "/admin" : "/login");
  return { session, tenantId, tenant, db: tenantDb(tenantId) };
}

/** Igual, exigiendo un rol mínimo dentro de la barbería. */
export async function requireRoleInTenant(min: Role): Promise<TenantContext> {
  const ctx = await requireTenantContext();
  if (ROLE_ORDER[ctx.session.role] < ROLE_ORDER[min]) redirect("/dashboard");
  return ctx;
}

/** Solo admin (orquestador, cross-tenant). */
export async function requireAdmin(): Promise<SessionClaims> {
  const session = await requireUser();
  if (session.role !== "admin") redirect("/dashboard");
  return session;
}

/** Versión sin redirect (server actions / API): lanza si falta sesión o tenant. */
export async function getTenantContextStrict(): Promise<TenantContext> {
  const session = await getValidSession();
  if (!session) throw new Error("unauthorized");
  const tenantId = await getActiveTenantId(session);
  if (!tenantId) throw new Error("no-tenant");
  const tenant = await getTenant(tenantId);
  if (!tenant) throw new Error("no-tenant");
  return { session, tenantId, tenant, db: tenantDb(tenantId) };
}
