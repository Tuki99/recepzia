"use server";
// Acciones de la propia cuenta (cualquier rol autenticado).
import { getValidSession } from "@/lib/auth";
import { changeOwnPasswordCore } from "@/lib/users";
import { rateLimit } from "@/lib/ratelimit";

export async function changeMyPassword(current: string, next: string) {
  const session = await getValidSession();
  if (!session) return { ok: false as const, error: "Sesión caducada — vuelve a entrar" };
  const rl = rateLimit(`chpw:${session.sub}`, 5, 15 * 60_000);
  if (!rl.ok) return { ok: false as const, error: "Demasiados intentos. Espera unos minutos." };
  return changeOwnPasswordCore(session.sub, current, next);
}
