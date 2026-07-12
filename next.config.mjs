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
};

export default nextConfig;
