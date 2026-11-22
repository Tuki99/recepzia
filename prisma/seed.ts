// Ruby — seed CLI (multi-tenant). Alternativa fiable: POST /api/dev/seed.
import { seedDatabase } from "../lib/seed-data";
import { prisma } from "../lib/db";

async function main() {
  console.log("🌱 Sembrando Ruby (multi-tenant)…");
  const r = await seedDatabase();
  console.log(`✅ ${r.tenants} barberías · Klasse(${r.klasse.barbers} barberos, ${r.klasse.clients} clientes) · Fade Room(${r.fade.barbers} barberos, ${r.fade.clients} clientes).`);
  console.log("\n👤 Accesos (contraseña ruby1234):");
  console.log("   admin@recepzia.com   (admin · orquestador, ve TODO)");
  console.log("   dueno@klasse.com     (propietario · Barbería Klasse)");
  console.log("   dueno@faderoom.com   (propietario · The Fade Room)");
  console.log("   jhon@klasse.com · leo@faderoom.com  (barberos)");
}

main()
  .then(async () => { await prisma.$disconnect(); process.exit(0); })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
