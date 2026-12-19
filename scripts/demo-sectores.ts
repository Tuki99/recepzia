// Crea los negocios ficticios de la demo por sector (demo-barberia, demo-dental…).
//   npx tsx scripts/demo-sectores.ts            → solo lista lo que haría
//   npx tsx scripts/demo-sectores.ts --aplicar  → crea los que falten
// Nunca toca ni borra un negocio que ya exista. Después hay que poner en
// Ajustes del admin «Negocio con el número de la demo» (demo.hubTenant) = slug
// del negocio que tiene conectado el 632.
import { ensureDemoTenants } from "../lib/demo-setup";
import { demoHubSlug } from "../lib/demo-hub";
import { prisma } from "../lib/db";

async function main() {
  const apply = process.argv.includes("--aplicar");
  const rows = await ensureDemoTenants({ apply });
  for (const r of rows) console.log(`${r.action.padEnd(7)} ${r.slug.padEnd(24)} ${r.botName.padEnd(6)} ${r.name}`);
  const hub = await demoHubSlug();
  console.log(hub ? `\nNúmero de la demo (hub): ${hub}` : "\nAún no hay hub: pon demo.hubTenant en Ajustes del admin para encender la demo por sector.");
  if (!apply) console.log("\nNo se ha cambiado nada. Repite con --aplicar para crear los que faltan.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
