-- Aviso de IA en el primer mensaje (Reglamento (UE) 2024/1689, art. 50) y baja de recordatorios (BAJA).
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "waOptOutAt" TIMESTAMP(3);
ALTER TABLE "WaConversation" ADD COLUMN IF NOT EXISTS "aiNoticeAt" TIMESTAMP(3);
