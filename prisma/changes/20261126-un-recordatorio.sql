-- Un solo recordatorio por defecto (24 h antes): cada plantilla de WhatsApp
-- fuera de la ventana de 24 h la cobra Meta. El segundo aviso queda opcional.
ALTER TABLE "Tenant" ALTER COLUMN "reminderHours" SET DEFAULT '[24]';
-- Barberías que seguían con el valor por defecto antiguo (Klasse se deja como está).
UPDATE "Tenant" SET "reminderHours" = '[24]'
  WHERE "reminderHours" = '[24,2]' AND name NOT ILIKE '%klasse%';
