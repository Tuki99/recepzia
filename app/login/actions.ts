"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { authenticate, startSession, endSession } from "@/lib/auth";

export interface LoginState {
  error?: string;
}

/** Solo rutas internas: una sola '/', ni '//' (protocolo-relativo) ni ':' (URL absoluta). */
function safeNext(next: string): string {
  if (next.startsWith("/") && !next.startsWith("//") && !next.includes(":")) return next;
  return "/dashboard";
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/dashboard");
  if (!email || !password) return { error: "Introduce tu email y contraseña." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || undefined;

  const res = await authenticate(email, password, ip);
  if (!res.ok) {
    if (res.reason === "locked") return { error: "Demasiados intentos fallidos. Cuenta bloqueada 15 minutos." };
    if (res.reason === "inactive") return { error: "Tu cuenta está desactivada. Contacta con el administrador." };
    return { error: "Email o contraseña incorrectos." };
  }

  await startSession(res.claims);
  // El admin no tiene barbería propia → va al orquestador.
  const dest = res.claims.role === "admin" ? "/admin" : safeNext(next);
  redirect(dest);
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}
