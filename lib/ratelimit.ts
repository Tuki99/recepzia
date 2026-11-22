// Rate limiting en memoria por proceso (un solo contenedor web → suficiente).
// Ventana fija por clave: rateLimit("login:1.2.3.4", 10, 300_000).
// Si algún día hay varias réplicas, sustituir por Redis manteniendo esta firma.
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, max: number, windowMs: number): { ok: boolean; retryAfterS: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterS: 0 };
  }
  b.count++;
  if (b.count > max) return { ok: false, retryAfterS: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  return { ok: true, retryAfterS: 0 };
}

/** IP real del cliente detrás de Caddy (x-forwarded-for) con fallback. */
export function clientIp(headers: Headers): string {
  const xf = headers.get("x-forwarded-for");
  return (xf ? xf.split(",")[0] : "").trim() || headers.get("x-real-ip") || "unknown";
}

/** Solo para tests: vacía el estado. */
export function _resetRateLimit() {
  buckets.clear();
}

// Limpieza periódica de ventanas caducadas (no retiene el proceso).
const timer = setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}, 60_000);
if (typeof timer.unref === "function") timer.unref();
