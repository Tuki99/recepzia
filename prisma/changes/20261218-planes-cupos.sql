-- Planes Solo/Equipo/Salud/Dental, fundadores, alta facturada y cupo mensual de conversaciones IA.
-- Compatible hacia atrás: solo añade columnas con valor por defecto y una tabla nueva.
ALTER TABLE "Tenant" ALTER COLUMN "plan" SET DEFAULT 'equipo';
ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "founder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "setupFeeBilled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "WaConversation" ADD COLUMN IF NOT EXISTS "aiWindowAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "BotMonthlyUsage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "conversations" INTEGER NOT NULL DEFAULT 0,
    "trialConversations" INTEGER NOT NULL DEFAULT 0,
    "alert80At" TIMESTAMP(3),
    "alert100At" TIMESTAMP(3),
    CONSTRAINT "BotMonthlyUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "BotMonthlyUsage_tenantId_month_key" ON "BotMonthlyUsage"("tenantId", "month");
DO $$ BEGIN
  ALTER TABLE "BotMonthlyUsage" ADD CONSTRAINT "BotMonthlyUsage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
