-- Fase 4: informe semanal, reseñas en Google y fin de prueba.
-- (Aplicado a mano el 22-nov-2026 con aplicar-fase4.sql; figura en BASELINE.)
ALTER TABLE "Booking" ADD COLUMN "reviewRequested" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Client" ADD COLUMN "lastReviewAskAt" TIMESTAMP(3);
ALTER TABLE "Tenant" ADD COLUMN "lastWeeklyReport" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "reviewEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "reviewUrl" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "trialEndsAt" TIMESTAMP(3),
  ADD COLUMN "trialNotified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "weeklyReportEnabled" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Tenant" SET "weeklyReportEnabled" = false;
