import { NextResponse } from "next/server";
import { seedDatabase } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

// Siembra la BD desde el proceso del dev server (evita el flakiness del CLI en Windows).
// Solo disponible fuera de producción.
export async function POST() {
  // Un `next dev` expuesto no puede convertirse en una vía anónima para
  // reinicializar datos. La siembra local exige una habilitación explícita y
  // efímera, nunca presente por defecto en un despliegue.
  if (process.env.NODE_ENV === "production" || process.env.ALLOW_DEV_SEED !== "1") {
    return NextResponse.json({ error: "no disponible" }, { status: 403 });
  }
  try {
    const counts = await seedDatabase();
    return NextResponse.json({ ok: true, counts });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
