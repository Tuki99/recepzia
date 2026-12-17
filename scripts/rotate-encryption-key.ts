// Rotación de ENCRYPTION_KEY (ver docs/ROTACION-SECRETOS.md).
//
//   ENCRYPTION_KEY_OLD=<vieja> ENCRYPTION_KEY_NEW=<nueva> DATABASE_URL=… npx tsx scripts/rotate-encryption-key.ts          # simulación
//   ENCRYPTION_KEY_OLD=<vieja> ENCRYPTION_KEY_NEW=<nueva> DATABASE_URL=… npx tsx scripts/rotate-encryption-key.ts --apply  # escribe
//
// Pasar las claves por entorno, nunca como argumentos (quedarían en el historial
// y en `ps`). Solo imprime recuentos, nunca valores. Idempotente: una segunda
// pasada no cambia nada. Después hay que poner la clave nueva en
// .env.production y reiniciar web: hasta entonces la web no puede descifrar.
import { PrismaClient } from "@prisma/client";
import { deriveKey } from "../lib/crypto";
import { rotateEncryptionKey } from "../lib/crypto-rotate";

async function main() {
  const oldRaw = process.env.ENCRYPTION_KEY_OLD || "";
  const newRaw = process.env.ENCRYPTION_KEY_NEW || "";
  if (!oldRaw || !newRaw) throw new Error("Faltan ENCRYPTION_KEY_OLD y/o ENCRYPTION_KEY_NEW en el entorno");
  const apply = process.argv.includes("--apply");
  const db = new PrismaClient();
  try {
    const s = await rotateEncryptionKey(db, deriveKey(oldRaw), deriveKey(newRaw), { apply });
    console.log(apply ? "MODO: escritura" : "MODO: simulación (añade --apply para escribir)");
    for (const [f, n] of Object.entries(s.byField)) console.log(`  ${f}: ${n}`);
    console.log(`Recifrados: ${s.rotated} · ya con la clave nueva: ${s.alreadyNew} · en texto plano (sin tocar): ${s.plain}`);
    console.log(s.applied ? "Escrito en la BD." : "No se ha escrito nada.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
