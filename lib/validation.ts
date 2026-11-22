// Ruby — esquemas de validación (zod) reutilizables en server actions.
import { z } from "zod";
import { normaliseAccentColor, normalisePrimaryColor } from "@/lib/brand";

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

/** Únicos campos que una edición parcial de servicio puede persistir. */
export const servicePatchSchema = serviceSchema
  .pick({ durationMin: true, priceCents: true })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: "No hay cambios de servicio",
  });
export type ServicePatch = z.infer<typeof servicePatchSchema>;

/**
 * Frontera runtime de los ajustes editables por el dueño.
 *
 * Las Server Actions reciben datos no confiables aunque TypeScript declare un
 * tipo más estrecho. El objeto es strict para impedir mass assignment sobre
 * plan, estado, secretos, IDs y relaciones Prisma.
 */
export const tenantSettingsRequestSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre no puede estar vacío").max(120).optional(),
    tagline: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(24).optional(),
    address: z.string().trim().max(200).optional(),
    city: z.string().trim().max(100).optional(),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color principal no válido").transform(normalisePrimaryColor).optional(),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color de acento no válido").transform(normaliseAccentColor).optional(),
    waitlistEnabled: z.boolean().optional(),
    depositEnabled: z.boolean().optional(),
    barberSeesRevenue: z.boolean().optional(),
    barberSeesAllCalendars: z.boolean().optional(),
    barberCanEditClients: z.boolean().optional(),
    barberCanManageOwnSchedule: z.boolean().optional(),
    barberCanCreateBookings: z.boolean().optional(),
    barberSeesClientPhones: z.boolean().optional(),
    loyaltyEnabled: z.boolean().optional(),
    loyaltyTarget: z.number().int().min(2).max(50).optional(),
    loyaltyReward: z.string().max(120).optional(),
    autoBlockAbuse: z.boolean().optional(),
    digestEnabled: z.boolean().optional(),
    digestPhone: z.string().max(24).optional(),
    digestHour: z.number().int().min(0).max(23).optional(),
    reminderHours: z.string().max(32).optional(),
    weeklyReportEnabled: z.boolean().optional(),
    reviewEnabled: z.boolean().optional(),
    reviewUrl: z.string().max(300).optional(),
    botName: z.string().max(30).optional(),
    botTone: z.enum(["cercano", "formal", "neutro"]).optional(),
    botGreeting: z.string().max(600).optional(),
    botPersona: z.string().max(2000).optional(),
    botSchedule: z.string().max(10_000).optional(),
    botClosedMessage: z.string().max(400).optional(),
    bookingMinLeadMin: z.number().int().min(0).max(2880).optional(),
    cancelWindowHours: z.number().int().min(0).max(168).optional(),
    offerTtlMin: z.number().int().min(5).max(1440).optional(),
    // Estado de transporte usado por SettingsForm; nunca es columna Prisma.
    telegramLinked: z.boolean().optional(),
  })
  .strict()
  .transform((request) => {
    const { telegramLinked, ...settings } = request;
    void telegramLinked;
    return settings;
  })
  .refine((settings) => Object.keys(settings).length > 0, {
    message: "No hay ajustes que guardar",
  });
export type TenantSettingsPatch = z.infer<typeof tenantSettingsRequestSchema>;

const tenantEntityId = z.string().min(1).max(191);

/** Payload de la reserva manual. `source` y precios nunca vienen del cliente. */
export const dashboardBookingSchema = z
  .object({
    clientId: tenantEntityId.optional(),
    clientName: z.string().trim().min(2).max(120).optional(),
    clientPhone: z
      .string()
      .trim()
      .regex(/^[+0-9 ()\-.]{6,20}$/, "Teléfono no válido")
      .optional(),
    barberId: tenantEntityId,
    serviceId: tenantEntityId,
    startIso: z.string().datetime({ offset: true }),
    note: z.string().trim().max(300).optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (input.clientId && (input.clientName || input.clientPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Identifica al cliente por ID o por sus datos, no por ambos",
      });
    }
    if (!input.clientId && (!input.clientName || !input.clientPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Faltan datos del cliente",
      });
    }
  });

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message || "Datos no válidos";
}

// ---------- Staff (Fase C) ----------
export const barberSchema = z.object({
  name: z.string().trim().min(2, "El nombre es demasiado corto").max(80),
  title: z.string().trim().max(60).optional(),
  phone: z.union([z.string().trim().regex(/^[+0-9 ()\-.]{6,20}$/, "Teléfono no válido"), z.literal("")]).optional(),
  bio: z.string().trim().max(500).optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido (formato #RRGGBB)").optional(),
  commission: z.number().int().min(0, "La comisión no puede ser negativa").max(100, "Máximo 100%").optional(),
});
export type BarberInput = z.infer<typeof barberSchema>;

// El identificador de acceso puede ser un nombre corto ("israel") o un email.
// Se normaliza igual que en lib/auth.ts y se guarda en el campo histórico
// `User.email` para preservar los logins existentes sin una migración de BD.
const loginIdentity = z.string()
  .trim()
  .toLowerCase()
  .min(3, "El nombre de usuario debe tener al menos 3 caracteres")
  .max(80, "El nombre de usuario es demasiado largo")
  .refine(
    (value) => /^[a-z0-9][a-z0-9._-]*$/.test(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Usa letras, números, punto, guion o un email válido"
  );

export const staffLoginSchema = z.object({
  username: loginIdentity,
  password: z.string().min(10, "La contraseña debe tener al menos 10 caracteres").max(72, "Máximo 72 caracteres"),
});
export type StaffLoginInput = z.infer<typeof staffLoginSchema>;

const MIN_OF_DAY = 0;
const MAX_OF_DAY = 1439; // 23:59 en minutos desde medianoche

export const scheduleRangeSchema = z
  .object({
    startMin: z.number().int().min(MIN_OF_DAY).max(MAX_OF_DAY),
    endMin: z.number().int().min(MIN_OF_DAY).max(MAX_OF_DAY),
  })
  .refine((r) => r.endMin > r.startMin, { message: "La hora de fin debe ser posterior a la de inicio" });

/** Horario semanal completo de un barbero: 0-7 días, cada uno con 0-3 franjas
 * (permite horario partido, ej. mañana+tarde con pausa de comida). */
export const weekScheduleSchema = z
  .array(
    z.object({
      weekday: z.number().int().min(0).max(6), // 0=domingo … 6=sábado (Date.getDay())
      ranges: z.array(scheduleRangeSchema).max(3, "Demasiadas franjas ese día"),
    })
  )
  .max(7, "Solo hay 7 días en la semana");
export type WeekScheduleInput = z.infer<typeof weekScheduleSchema>;

export const scheduleExceptionSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (YYYY-MM-DD)"),
    type: z.enum(["off", "custom"]).default("off"),
    startMin: z.number().int().min(MIN_OF_DAY).max(MAX_OF_DAY).optional(),
    endMin: z.number().int().min(MIN_OF_DAY).max(MAX_OF_DAY).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .refine((e) => e.type !== "custom" || (e.startMin !== undefined && e.endMin !== undefined && e.endMin > e.startMin), {
    message: "Indica un rango de horas válido para una excepción parcial",
  });
export type ScheduleExceptionInput = z.infer<typeof scheduleExceptionSchema>;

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

// Edición de ficha de cliente (además del alta básica de clientSchema).
export const clientUpdateSchema = clientSchema.extend({
  notes: z.string().max(2000, "Notas demasiado largas").optional(),
  botNotes: z.string().max(2000, "Memoria demasiado larga").optional(),
  birthday: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida"), z.literal(""), z.null()]).optional(),
  preferredBarberId: z.union([z.string(), z.literal(""), z.null()]).optional(),
});
export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>;
