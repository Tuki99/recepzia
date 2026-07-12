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
  tokenVersion?: number; // debe coincidir con User.tokenVersion; si no, el JWT está revocado
}

// Valor de respaldo SOLO para desarrollo. En producción es un secreto prohibido:
// si AUTH_SECRET falta o coincide con esto, se aborta (fail-closed) para que un
// despliegue mal configurado NO pueda firmar ni aceptar JWTs forjables.
const DEV_FALLBACK_SECRET = "ruby-dev-secret-cambia-esto-por-uno-aleatorio";

function secretValue(): string {
  const s = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!s || s === DEV_FALLBACK_SECRET) {
      throw new Error(
        "AUTH_SECRET no configurado (o usa el valor por defecto) en producción. " +
          "Genera uno con `openssl rand -base64 32` y ponlo en .env.production."
      );
    }
    return s;
  }
  return s || DEV_FALLBACK_SECRET;
}

const secret = () => new TextEncoder().encode(secretValue());

export async function encodeSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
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
