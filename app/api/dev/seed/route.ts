import { NextResponse } from "next/server";
import { seedDatabase } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

// Siembra la BD desde el proceso del dev server (evita el flakiness del CLI en Windows).
// Solo disponible fuera de producción.
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "no disponible en producción" }, { status: 403 });
  }
  try {
    const counts = await seedDatabase();
    return NextResponse.json({ ok: true, counts });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
