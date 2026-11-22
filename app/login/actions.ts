"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { authenticate, startSession, endSession } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { safeInternalPath } from "@/lib/navigation";

export interface LoginState {
  error?: string;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  // `email` se conserva como fallback para clientes/formularios antiguos.
  const identity = String(formData.get("identity") || formData.get("email") || "");
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/dashboard");
  if (!identity || !password) return { error: "Introduce tu usuario o email y contraseña." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || undefined;

  // Freno por IP (spraying) y por IP+cuenta, antes de tocar la BD.
  const byIp = rateLimit(`login:ip:${ip || "unknown"}`, 10, 5 * 60_000);
  const byIpUser = rateLimit(`login:ipu:${ip || "unknown"}:${identity.toLowerCase().trim()}`, 5, 15 * 60_000);
  if (!byIp.ok || !byIpUser.ok) {
    return { error: "Demasiados intentos desde esta conexión. Espera unos minutos y vuelve a probarlo." };
  }

  const res = await authenticate(identity, password, ip);
  if (!res.ok) {
    // Mensaje único: no revelamos si la cuenta existe, está bloqueada o inactiva.
    return { error: "No se ha podido iniciar sesión. Revisa el usuario o email y la contraseña; tras varios intentos fallidos la cuenta se pausa unos minutos." };
  }

  await startSession(res.claims);
  // El admin no tiene barbería propia → va al orquestador.
  const dest = res.claims.role === "admin" ? "/admin" : safeInternalPath(next);
  redirect(dest);
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}
