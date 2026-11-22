"use server";
// Actions de la ficha admin de un tenant.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/ctx";
import { updateTenantAdminCore, deleteTenantCore, type TenantPatch } from "@/lib/tenants";

export async function adminUpdateTenant(tenantId: string, patch: TenantPatch) {
  const session = await requireAdmin();
  const res = await updateTenantAdminCore(tenantId, patch, session.email);
  revalidatePath(`/admin/tenants/${tenantId}`);
  revalidatePath("/admin");
  return res;
}

export async function adminDeleteTenant(tenantId: string, confirmSlug: string) {
  const session = await requireAdmin();
  const res = await deleteTenantCore(tenantId, confirmSlug, session.email);
  if (!res.ok) return res;
  revalidatePath("/admin");
  redirect("/admin");
}
