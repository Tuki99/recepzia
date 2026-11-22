"use server";
// Server actions de /admin/users. Los guards de sesión viven aquí;
// la lógica pura y testeable, en lib/users.ts.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/ctx";
import { createUserCore, updateUserCore, resetPasswordCore, type PanelRole } from "@/lib/users";

export async function adminCreateUser(input: { email: string; name: string; role: PanelRole; tenantId?: string | null }) {
  const session = await requireAdmin();
  const res = await createUserCore({ ...input, actor: session.email });
  revalidatePath("/admin/users");
  return res;
}

export async function adminUpdateUser(
  id: string,
  patch: { name?: string; role?: PanelRole; active?: boolean; tenantId?: string | null }
) {
  const session = await requireAdmin();
  // Anti-autobloqueo: un admin no puede desactivarse ni quitarse el rol a sí mismo.
  if (id === session.sub && (patch.active === false || (patch.role !== undefined && patch.role !== "admin"))) {
    return { ok: false as const, error: "No puedes desactivarte ni cambiarte el rol a ti mismo" };
  }
  const res = await updateUserCore(id, patch, session.email);
  revalidatePath("/admin/users");
  return res;
}

export async function adminResetPassword(id: string) {
  const session = await requireAdmin();
  return resetPasswordCore(id, session.email);
}
