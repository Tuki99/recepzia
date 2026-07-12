# Ruby — imagen de producción (Next.js + Prisma/Postgres)
FROM node:20-slim AS base
# Prisma necesita openssl; tzdata para que TZ funcione (node:20-slim no trae
# /usr/share/zoneinfo, sin él la var TZ se ignora en silencio y Date corre en UTC).
RUN apt-get update -y && apt-get install -y openssl ca-certificates tzdata && rm -rf /var/lib/apt/lists/*
# Zona horaria del proceso: alinea el display (fmtTime/fmtDateShort) y cualquier
# `new Date()` a hora peninsular. La generación de huecos (slots.ts) ya es
# correcta por tenant.timezone e independiente de esto.
ENV TZ=Europe/Madrid
WORKDIR /app

# --- dependencias ---
FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci

# --- build ---
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Cliente Prisma contra el esquema PostgreSQL de producción
RUN npx prisma generate --schema=prisma/schema.postgres.prisma
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx next build

# --- runtime ---
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.mjs ./next.config.mjs
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/lib ./lib
COPY --from=build /app/scripts ./scripts

EXPOSE 3030
# Crea/actualiza el esquema, aplica los constraints que Prisma no modela (EXCLUDE
# anti doble-reserva, idempotente), y arranca. db push es idempotente y NO acepta
# pérdida de datos: si un cambio fuese destructivo, falla para revisarlo a mano.
CMD ["sh", "-c", "npx prisma db push --schema=prisma/schema.postgres.prisma --skip-generate && npx prisma db execute --file prisma/constraints.sql --schema=prisma/schema.postgres.prisma && npx next start -p 3030"]
