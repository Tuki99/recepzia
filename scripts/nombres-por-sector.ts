// Multisector — pone a los negocios existentes el asistente de su sector.
// Todos los tenants nacieron con botName "Ruby" (valor por defecto del esquema).
// Sólo toca los que NO son barbería y siguen con "Ruby" o vacío: si el dueño
// eligió otro nombre, se respeta.
//
// Uso:
//   npx tsx scripts/nombres-por-sector.ts           → sólo lista (no cambia nada)
//   npx tsx scripts/nombres-por-sector.ts --aplicar → aplica y deja auditoría
import { prisma } from "../lib/db";
import { assistantNameFor } from "../lib/vertical";

async function main() {
  const apply = process.argv.includes("--aplicar");
  const tenants = await prisma.tenant.findMany({
    where: { vertical: { not: "barberia" }, botName: { in: ["Ruby", ""] } },
    select: { id: true, slug: true, vertical: true, botName: true },
    orderBy: { slug: "asc" },
  });
  if (!tenants.length) {
    console.log("Nada que cambiar: ningún negocio de otro sector sigue con «Ruby».");
    return;
  }
  for (const t of tenants) {
    const next = assistantNameFor(t.vertical);
    console.log(`${apply ? "✔" : "·"} ${t.slug} (${t.vertical}): «${t.botName || "(vacío)"}» → «${next}»`);
    if (!apply) continue;
    await prisma.tenant.update({ where: { id: t.id }, data: { botName: next } });
    await prisma.auditLog.create({
      data: { tenantId: t.id, actor: "admin", action: "settings.updated", entity: "tenant", entityId: t.id, summary: `Asistente renombrado a ${next} (nombre de su sector)` },
    });
  }
  if (!apply) console.log(`\n${tenants.length} negocio(s). Nada cambiado: repite con --aplicar.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
