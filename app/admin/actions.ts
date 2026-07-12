"use server";

import { redirect } from "next/navigation";
import { getSession, setActiveTenant } from "@/lib/auth";

export async function enterTenant(tenantId: string): Promise<void> {
  const session = await getSession();
  if (!session || session.role !== "admin") return;
  await setActiveTenant(tenantId);
  redirect("/dashboard");
}
