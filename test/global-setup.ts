import { execSync } from "node:child_process";
import { basename, dirname, resolve } from "node:path";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";

function isolatedTestDbFile() {
  const url = process.env.RUBY_TEST_DATABASE_URL;
  if (!url?.startsWith("file:")) {
    throw new Error("RUBY_TEST_DATABASE_URL aislada no configurada");
  }

  const file = resolve(url.slice("file:".length));
  const safeName = /^ruby-vitest-\d+-[0-9a-f-]+[.]db$/i.test(basename(file));
  if (dirname(file) !== resolve(tmpdir()) || !safeName) {
    throw new Error(`Ruta SQLite de test no segura: ${file}`);
  }
  return file;
}

function removeTestDb(file: string) {
  for (const suffix of ["", "-journal", "-shm", "-wal"]) {
    try {
      rmSync(file + suffix);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}

export default function setup() {
  const testDbFile = isolatedTestDbFile();
  process.env.DATABASE_URL =
    "file:" + testDbFile.replace(/\\/g, "/");

  // Empezar de una BD vacía. La guarda anterior limita cualquier borrado a un
  // artefacto ruby-vitest-* dentro del directorio temporal del sistema.
  removeTestDb(testDbFile);
  execSync(
    "npx prisma db push --schema=prisma/schema.prisma --skip-generate",
    { stdio: "inherit", env: process.env, cwd: resolve(__dirname, "..") }
  );
  return () => {
    removeTestDb(testDbFile);
  };
}
