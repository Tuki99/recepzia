// One-shot: cifra los secretos de Meta que sigan en texto plano en la tabla
// Tenant (migración al esquema enc:v1 de lib/crypto.ts). Idempotente: los ya
// cifrados se saltan. Requiere ENCRYPTION_KEY en el entorno (en prod).
//   npx tsx scripts/encrypt-wa-secrets.ts
import { prisma } from "../lib/db";
import { encryptSecret, isEncrypted } from "../lib/crypto";

async function main() {
  const tenants = await prisma.tenant.findMany({ select: { id: true, slug: true, waAccessToken: true, waAppSecret: true } });
  let changed = 0;
  for (const t of tenants) {
    const patch: Record<string, string> = {};
    if (t.waAccessToken && !isEncrypted(t.waAccessToken)) patch.waAccessToken = encryptSecret(t.waAccessToken);
    if (t.waAppSecret && !isEncrypted(t.waAppSecret)) patch.waAppSecret = encryptSecret(t.waAppSecret);
    if (Object.keys(patch).length) {
      await prisma.tenant.update({ where: { id: t.id }, data: patch });
      changed++;
      console.log(`✔ ${t.slug}: ${Object.keys(patch).join(", ")} cifrados`);
    } else {
      console.log(`· ${t.slug}: nada que cifrar`);
    }
  }
  console.log(`Hecho: ${changed}/${tenants.length} tenants actualizados.`);
}

main().then(async () => { await prisma.$disconnect(); process.exit(0); })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
