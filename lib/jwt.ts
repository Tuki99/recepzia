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

// ── Propuestas de acción del asistente (propuesta → confirmación → ejecución) ──
// Firmadas con el mismo secreto pero con otra audiencia: un token de sesión no
// sirve como propuesta ni al revés. Caducan pronto y van ligadas al negocio y
// al usuario que las vio; el servidor ejecuta SOLO lo que dice el token.
const ACTION_AUD = "ruby-ai-action";

export interface ActionClaims {
  t: string; // tenantId
  u: string; // userId (session.sub)
  tool: string;
  args: Record<string, unknown>;
  n: string; // nonce de un solo uso
}

export async function signActionProposal(claims: ActionClaims, ttlSec = 600): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(ACTION_AUD)
    .setIssuedAt()
    .setExpirationTime(`${ttlSec}s`)
    .sign(secret());
}

export async function verifyActionProposal(token: string): Promise<ActionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: ACTION_AUD });
    const p = payload as unknown as ActionClaims;
    if (typeof p.t !== "string" || typeof p.u !== "string" || typeof p.tool !== "string" || typeof p.n !== "string" || typeof p.args !== "object" || !p.args) return null;
    return { t: p.t, u: p.u, tool: p.tool, args: p.args, n: p.n };
  } catch {
    return null;
  }
}

// ── Pase temporal del inicio de sesión en dos pasos ──
// Tras la contraseña correcta de una cuenta con verificación activada, solo se
// entrega este pase (5 min, otra audiencia): no sirve como sesión.
const TWOFA_AUD = "ruby-2fa";
export const TWOFA_COOKIE = "ruby_2fa";

export async function sign2faPending(userId: string, next: string): Promise<string> {
  return new SignJWT({ u: userId, next })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(TWOFA_AUD)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secret());
}

export async function verify2faPending(token: string): Promise<{ u: string; next: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: TWOFA_AUD });
    const p = payload as unknown as { u?: unknown; next?: unknown };
    if (typeof p.u !== "string") return null;
    return { u: p.u, next: typeof p.next === "string" ? p.next : "/dashboard" };
  } catch {
    return null;
  }
}
