// Ruby — importa leads de prospección al modelo Lead (CLI).
// Uso: npx tsx scripts/import-leads.ts <ruta.json> [--copy]
//   <ruta.json>: array JSON de leads (o { "leads": [...] }).
//   --copy: además genera el copy de venta con la IA (requiere OPENAI_API_KEY o ANTHROPIC_API_KEY).
import { readFileSync } from "fs";
import { prisma } from "../lib/db";
import { importLeads, parseLeadsInput } from "../lib/leads/import";

async function main() {
  const file = process.argv[2];
  const withCopy = process.argv.includes("--copy");
  if (!file) {
    console.error("Uso: npx tsx scripts/import-leads.ts <ruta.json> [--copy]");
    process.exit(1);
  }
  const rows = parseLeadsInput(JSON.parse(readFileSync(file, "utf8")));
  console.log(`Leyendo ${rows.length} leads de ${file}…`);
  const r = await importLeads(rows, { withCopy });
  if (r.errors.length) r.errors.forEach((e) => console.warn(`  ⚠ ${e}`));
  console.log(`✅ Importado. Creados: ${r.created} · actualizados: ${r.updated} · descartados/saltados: ${r.skipped} · con copy: ${r.copied}.`);
}

main()
  .then(async () => { await prisma.$disconnect(); process.exit(0); })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
