// JWT edge-safe (solo jose) — usable desde el middleware y desde el servidor.
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "./constants";

export interface SessionClaims {
  sub: string; // userId
  email: string;
  name: string;
  role: Role;
  tenantId: string | null; // null = admin de Recepzia (cross-tenant)
  barberId?: string | null;
}

const secret = () =>
  new TextEncoder().encode(
    process.env.AUTH_SECRET || "ruby-dev-secret-cambia-esto-por-uno-aleatorio"
  );

export async function encodeSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
}

export async function decodeSession(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as SessionClaims;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = "ruby_session";
// Cookie con el tenant activo cuando el admin entra a un panel concreto.
export const ACTIVE_TENANT_COOKIE = "ruby_tenant";
