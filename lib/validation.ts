// Ruby — esquemas de validación (zod) reutilizables en server actions.
import { z } from "zod";

export const clientSchema = z.object({
  name: z.string().trim().min(2, "El nombre es demasiado corto"),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9 ()\-.]{6,20}$/, "Teléfono no válido (usa solo números, +, espacios)"),
  email: z.union([z.string().trim().email("Email no válido"), z.literal("")]).optional(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "El nombre es demasiado corto"),
  durationMin: z.number().int().positive("La duración debe ser mayor que 0").max(600, "Duración demasiado larga"),
  priceCents: z.number().int().min(0, "El precio no puede ser negativo").max(10_000_00, "Precio fuera de rango"),
  category: z.string().trim().optional(),
});

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message || "Datos no válidos";
}

// ---------- Leads ----------
export const leadStatusEnum = z.enum([
  "nuevo",
  "por_contactar",
  "contactado",
  "demo",
  "propuesta",
  "ganado",
  "perdido",
  "descartado",
]);

const optionalEmail = z.union([z.string().trim().email("Email no válido"), z.literal("")]).optional();

/** Campos editables de un lead desde el panel (todos opcionales: es un patch). */
export const leadPatchSchema = z.object({
  status: leadStatusEnum.optional(),
  notes: z.string().max(5000, "Notas demasiado largas").optional(),
  owner: z.string().trim().max(80).optional(),
  nextFollowUpAt: z.string().nullable().optional(), // ISO (yyyy-mm-dd) o null
  phone: z.string().trim().max(40).optional(),
  email: optionalEmail,
  website: z.string().trim().max(300).optional(),
  instagram: z.string().trim().max(80).optional(),
  bookingSystem: z.string().trim().max(40).optional(),
  hasWhatsapp: z.boolean().optional(),
  igActive: z.boolean().optional(),
  hasOnlineBooking: z.boolean().optional(),
  singleLocation: z.boolean().optional(),
  saturated: z.boolean().optional(),
  igFollowers: z.number().int().min(0).max(100_000_000, "Cifra de seguidores fuera de rango").nullable().optional(),
  googleRating: z.number().min(0).max(5, "Máximo 5").nullable().optional(),
  googleReviews: z.number().int().min(0).max(1_000_000, "Nº de reseñas fuera de rango").nullable().optional(),
  sizeEstimate: z.number().int().min(0).max(500, "Tamaño fuera de rango").nullable().optional(),
});
export type LeadPatch = z.infer<typeof leadPatchSchema>;

/** Registro manual de actividad → Interaction. */
export const interactionSchema = z.object({
  channel: z.enum(["call", "visit", "email", "instagram", "whatsapp", "note"]),
  direction: z.enum(["out", "in"]).default("out"),
  status: z.enum(["sent", "replied", "no_answer", "bounced", "done"]).default("done"),
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().max(4000, "Texto demasiado largo").optional(),
  occurredAt: z.string().optional(), // ISO; por defecto ahora
});
export type InteractionInput = z.infer<typeof interactionSchema>;

/** Envío de un email a un lead desde el panel. */
export const emailSendSchema = z.object({
  to: z.string().trim().email("Email de destino no válido"),
  subject: z.string().trim().min(1, "El asunto no puede estar vacío").max(200, "Asunto demasiado largo"),
  bodyHtml: z.string().trim().min(1, "El cuerpo no puede estar vacío").max(50000, "El correo es demasiado largo"),
});
export type EmailSendInput = z.infer<typeof emailSendSchema>;

/** Firma / datos de remitente del usuario (Ajustes). */
export const signatureSchema = z.object({
  signatureHtml: z.string().max(20000, "Firma demasiado larga").optional(),
  senderName: z.string().trim().max(120).optional(),
  senderRole: z.string().trim().max(120).optional(),
  replyTo: z.union([z.string().trim().email("Email de respuesta no válido"), z.literal("")]).optional(),
});
export type SignatureInput = z.infer<typeof signatureSchema>;
