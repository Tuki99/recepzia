import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";

// Una SQLite distinta por invocación evita que dos `vitest run` concurrentes
// borren o recreen la base del otro. Siempre vive fuera del repositorio.
const TEST_DB_FILE = resolve(
  tmpdir(),
  `ruby-vitest-${process.pid}-${randomUUID()}.db`
);
const TEST_DB = "file:" + TEST_DB_FILE.replace(/\\/g, "/");

// `globalSetup` se ejecuta fuera del entorno de cada test: esta variable
// específica le entrega exactamente la misma ruta que recibirán los workers.
process.env.RUBY_TEST_DATABASE_URL = TEST_DB;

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
    env: {
      DATABASE_URL: TEST_DB,
      RUBY_TEST_DATABASE_URL: TEST_DB,
      NODE_ENV: "test",
      // El aviso de IA del primer mensaje se prueba en bot-ai-notice.test.ts;
      // apagado en el resto para no reescribir sus aserciones de texto.
      BOT_AI_NOTICE: "off",
    },
    fileParallelism: false,
  },
});
