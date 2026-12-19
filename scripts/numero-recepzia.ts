// Pasa el 632 275 202 al negocio «Recepzia» (hub de la demo por sector).
//   npx tsx scripts/numero-recepzia.ts                      → solo dice qué haría
//   npx tsx scripts/numero-recepzia.ts --aplicar            → lo hace
//   npx tsx scripts/numero-recepzia.ts --desde <slug> ...   → si no encuentra el número solo
// Mueve las credenciales de WhatsApp sin mostrarlas, crea el negocio
// «recepzia» si no existe y pone demo.hubTenant = recepzia. No borra nada.
import { adoptRecepziaNumber } from "../lib/demo-adopt";
import { prisma } from "../lib/db";

async function main() {
  const apply = process.argv.includes("--aplicar");
  const i = process.argv.indexOf("--desde");
  const fromSlug = i > 0 ? process.argv[i + 1] : undefined;
  const r = await adoptRecepziaNumber({ apply, fromSlug, actor: "script numero-recepzia" });
  if (!r.ok) { console.error("No se hace nada: " + r.error); process.exitCode = 1; return; }
  if (r.error) { console.log(r.error); return; }
  console.log(`Número en: ${r.from!.slug} (${r.from!.name})`);
  console.log(r.hubExists ? "El negocio «recepzia» ya existe: se le pasa el número." : "Se crea el negocio «recepzia» y se le pasa el número.");
  console.log(r.applied ? "\nHecho. La demo por sector queda encendida (demo.hubTenant = recepzia)." : "\nNo se ha cambiado nada. Repite con --aplicar.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
