// Planes (dic-2026) — pasa los negocios con el plan antiguo (ruby, ruby_pro)
// al plan nuevo de su sector: dental → Dental; fisio, podología, clínica →
// Salud; resto → Equipo. Mientras no se ejecute, la app ya los trata como
// Equipo. Sólo cambia el plan: el precio pactado (mrrCents) NO se toca.
//
// Uso:
//   npx tsx scripts/planes-antiguos.ts           → sólo lista (no cambia nada)
//   npx tsx scripts/planes-antiguos.ts --aplicar → aplica y deja auditoría
import { prisma } from "../lib/db";
import { PLAN_IDS, PLANS, defaultPlanForVertical, eurCents } from "../lib/plans";

async function main() {
  const apply = process.argv.includes("--aplicar");
  const tenants = await prisma.tenant.findMany({
    where: { plan: { notIn: PLAN_IDS } },
    select: { id: true, slug: true, vertical: true, plan: true, mrrCents: true, status: true },
    orderBy: { slug: "asc" },
  });
  if (!tenants.length) {
    console.log("Nada que cambiar: todos los negocios tienen un plan nuevo.");
    return;
  }
  for (const t of tenants) {
    const next = defaultPlanForVertical(t.vertical);
    const priceNote = t.mrrCents === PLANS[next].priceCents ? "" : ` (precio pactado ${eurCents(t.mrrCents)}, el del plan es ${eurCents(PLANS[next].priceCents)}: revísalo en la ficha)`;
    console.log(`${apply ? "✔" : "·"} ${t.slug} [${t.status}] (${t.vertical}): «${t.plan}» → «${next}»${priceNote}`);
    if (!apply) continue;
    await prisma.tenant.update({ where: { id: t.id }, data: { plan: next } });
    await prisma.auditLog.create({
      data: { tenantId: t.id, actor: "admin", action: "tenant.updated", entity: "tenant", entityId: t.id, summary: `Plan antiguo «${t.plan}» → ${PLANS[next].label}` },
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
