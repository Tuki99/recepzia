-- Verificación en dos pasos (TOTP) para las cuentas que la activen.
ALTER TABLE "User" ADD COLUMN "totpSecret" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "totpEnabledAt" TIMESTAMP(3),
  ADD COLUMN "totpLastStep" INTEGER NOT NULL DEFAULT 0;
