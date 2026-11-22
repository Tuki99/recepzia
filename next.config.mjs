import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Raíz del proyecto (evita confusión por múltiples lockfiles en directorios padre)
  outputFileTracingRoot: __dirname,
  // El bot y Prisma corren en server; evitamos que el bundler intente empaquetar binarios nativos
  serverExternalPackages: ["@prisma/client", "bcryptjs", "@whiskeysockets/baileys", "pino", "pino-pretty", "qrcode"],
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Aplicada (no solo reportada): bloquea recursos de terceros y framing.
          // `unsafe-inline` sigue siendo deuda técnica de Next/estilos actuales;
          // retirarlo requiere nonces o hashes y una QA visual separada.
          { key: "Content-Security-Policy", value: "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;
