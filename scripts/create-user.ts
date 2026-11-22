// Ruby — crea un usuario del panel (para producción).
// Uso: npx tsx scripts/create-user.ts <email> <password> [role] [nombre...]
//   role: admin | owner | barber  (def. owner)
// Ej:  npx tsx scripts/create-user.ts dueno@barberia.com Sup3rClave owner Antonio Pérez
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db";

async function main() {
  const [email, password, role = "owner", ...nameParts] = process.argv.slice(2);
  if (!email || !password) {
    console.error("Uso: npx tsx scripts/create-user.ts <email> <password> [role] [nombre...]");
    process.exit(1);
  }
  if (!["admin", "owner", "barber"].includes(role)) {
    console.error(`Rol inválido: ${role}. Usa admin | owner | barber.`);
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Contraseña demasiado corta: mínimo 10 caracteres (política de seguridad).");
    process.exit(1);
  }
  const name = nameParts.join(" ") || email.split("@")[0];
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: { passwordHash, role, name, active: true },
    create: { email: email.toLowerCase(), passwordHash, role, name },
  });
  console.log(`✅ Usuario listo: ${user.email} (${user.role})`);
}

main()
  .then(async () => { await prisma.$disconnect(); process.exit(0); })
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
