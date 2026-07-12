import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { rmSync } from "node:fs";

// Crea el esquema sqlite de test una vez, antes de toda la suite, y lo borra al
// terminar. Usa el esquema dev (sqlite) — mismo modelo que producción (postgres).
const TEST_DB_FILE = resolve(__dirname, "../prisma/test.db");

export default function setup() {
  process.env.DATABASE_URL = "file:" + TEST_DB_FILE.replace(/\\/g, "/");
  // Empezar de una BD vacía (no destructivo: solo borramos el fichero temporal
  // de test). Un `db push` sobre BD vacía solo CREA tablas -> sin --force-reset.
  try {
    rmSync(TEST_DB_FILE);
  } catch {
    /* no existía */
  }
  execSync(
    "npx prisma db push --schema=prisma/schema.prisma --skip-generate",
    { stdio: "inherit", env: process.env, cwd: resolve(__dirname, "..") }
  );
  return () => {
    try {
      rmSync(TEST_DB_FILE);
    } catch {
      /* ignore */
    }
  };
}
