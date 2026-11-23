"use server";

import { redirect } from "next/navigation";
import { headers, cookies } from "next/headers";
import { authenticate, startSession, endSession } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { safeInternalPath } from "@/lib/navigation";
import { sign2faPending, verify2faPending, TWOFA_COOKIE } from "@/lib/jwt";
import { needsSecondFactor, verifySecondFactor } from "@/lib/second-factor";

export interface LoginState {
  error?: string;
  /** La contraseña es correcta y falta el código de la app de autenticación. */
  needCode?: boolean;
  /** Identifica cada intento (para reiniciar el paso del código). */
  n?: number;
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

  // Cuenta con verificación en dos pasos: todavía no hay sesión, solo un pase
  // de 5 minutos para escribir el código.
  if (await needsSecondFactor(res.claims.sub)) {
    const store = await cookies();
    store.set(TWOFA_COOKIE, await sign2faPending(res.claims.sub, next), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/login", maxAge: 5 * 60,
    });
    return { needCode: true, n: Date.now() };
  }

  await startSession(res.claims);
  // El admin no tiene barbería propia → va al orquestador.
  const dest = res.claims.role === "admin" ? "/admin" : safeInternalPath(next);
  redirect(dest);
}

export async function verifyCodeAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const code = String(formData.get("code") || "").replace(/\s+/g, "");
  const store = await cookies();
  const pending = await verify2faPending(store.get(TWOFA_COOKIE)?.value || "");
  if (!pending) return { error: "Han pasado más de 5 minutos. Vuelve a escribir tu contraseña." };
  if (!rateLimit(`login:2fa:${pending.u}`, 5, 10 * 60_000).ok) {
    store.delete({ name: TWOFA_COOKIE, path: "/login" });
    return { error: "Demasiados códigos incorrectos. Espera unos minutos y vuelve a entrar." };
  }
  const res = await verifySecondFactor(pending.u, code);
  if (!res.ok) return { needCode: true, error: "Código incorrecto. Escribe el que muestra ahora la app." };
  store.delete({ name: TWOFA_COOKIE, path: "/login" });
  await startSession(res.claims);
  redirect(res.claims.role === "admin" ? "/admin" : safeInternalPath(pending.next));
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}
