// One-off: realinea el branding de los tenants demo a la paleta Recepzia.
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const p = await db.tenant.updateMany({ where: { primaryColor: "#E11D48" }, data: { primaryColor: "#A8423B" } });
const a = await db.tenant.updateMany({ where: { accentColor: "#C9A96E" }, data: { accentColor: "#C9A24B" } });
const all = await db.tenant.findMany({ select: { name: true, primaryColor: true, accentColor: true } });

console.log(`primaryColor actualizados: ${p.count} · accentColor: ${a.count}`);
console.table(all);

await db.$disconnect();
process.exit(0);
