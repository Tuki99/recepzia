import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// DB de test sqlite AISLADA (nunca toca dev.db ni producción). Ruta absoluta
// para que tanto el cliente Prisma como `prisma db push` resuelvan igual.
const TEST_DB = "file:" + resolve(__dirname, "prisma/test.db").replace(/\\/g, "/");

export default defineConfig({
  resolve: {
    alias: {
      // Neutraliza `import "server-only"` fuera del bundler de Next.
      "server-only": resolve(__dirname, "test/stubs/server-only.ts"),
      // Alias de rutas del proyecto (equivalente a tsconfig paths "@/*").
      "@": resolve(__dirname),
    },
  },
  test: {
    environment: "node",
    globalSetup: ["./test/global-setup.ts"],
    include: ["test/**/*.test.ts"],
    env: { DATABASE_URL: TEST_DB, NODE_ENV: "test" },
    fileParallelism: false,
  },
});
