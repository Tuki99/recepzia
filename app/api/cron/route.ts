import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { runCronOnce } from "@/lib/cron";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // sin secreto configurado: nunca autorizar (evita un cron abierto por descuido)
  const provided = req.headers.get("x-cron-secret");
  if (!provided) return false;
  const expected = Buffer.from(secret);
  const got = Buffer.from(provided);
  if (expected.length !== got.length) return false; // timingSafeEqual exige misma longitud
  return crypto.timingSafeEqual(expected, got);
}

// Disparado por el crontab del sistema cada 5 min (ver deploy/DEPLOY.md).
// Idempotente: recordatorios y caducidad de ofertas van por CAS, así que una
// invocación solapada o repetida no duplica envíos.
export async function POST(req: Request) {
  const rl = rateLimit(`cron:${clientIp(req.headers)}`, 30, 60_000);
  if (!rl.ok) return new NextResponse("rate limited", { status: 429 });
  if (!isAuthorized(req)) return new NextResponse("forbidden", { status: 403 });
  try {
    const summary = await runCronOnce();
    return NextResponse.json(summary);
  } catch (e) {
    // Un fallo aquí es previo al bucle por-tenant (que ya aísla sus propios
    // errores) — p.ej. la propia consulta de tenants. No lo tragamos: un 500
    // controlado deja rastro en el log del contenedor y en el log del
    // crontab (curl -f), a diferencia de dejar que Next.js lo convierta en
    // una página de error genérica sin loguear nada aquí.
    console.error("cron: fallo no controlado en runCronOnce", e);
    return NextResponse.json({ error: "cron failed" }, { status: 500 });
  }
}
