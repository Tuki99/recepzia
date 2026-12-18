// La recepcionista configurable (fase A3): nombre, saludo, tono, horario de
// atención y reglas de reserva/cancelación por tenant. Helpers puros.
import { assistantNameFor, verticalOf } from "./vertical";

export interface ReceptionistTenant {
  name: string;
  botName: string;
  botTone: string;
  botGreeting: string;
  botPersona: string;
  botSchedule: string;
  botClosedMessage: string;
  bookingMinLeadMin: number;
  cancelWindowHours: number;
  offerTtlMin: number;
  timezone: string;
  /** Sector del negocio: da el nombre de asistente por defecto si botName está vacío. */
  vertical?: string | null;
}

/** Nombre con el que se presenta el asistente: el del dueño o el del sector. */
export function botNameOf(tenant: { botName?: string | null; vertical?: string | null }): string {
  return (tenant.botName || "").trim() || assistantNameFor(tenant.vertical);
}

export interface ScheduleSlot { d: number; de: string; a: string }

/** Parse tolerante del horario JSON [{d:0-6 (0=domingo), de:"09:00", a:"20:00"}]. */
export function parseBotSchedule(json: string): ScheduleSlot[] {
  if (!json || !json.trim()) return [];
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (s): s is ScheduleSlot =>
        s && Number.isInteger(s.d) && s.d >= 0 && s.d <= 6 &&
        /^\d{1,2}:\d{2}$/.test(s.de || "") && /^\d{1,2}:\d{2}$/.test(s.a || "")
    );
  } catch {
    return [];
  }
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** ¿La recepcionista atiende ahora? Sin horario configurado → 24/7. */
export function isBotOpen(tenant: Pick<ReceptionistTenant, "botSchedule" | "timezone">, now = new Date()): boolean {
  const slots = parseBotSchedule(tenant.botSchedule);
  if (slots.length === 0) return true;
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: tenant.timezone || "Europe/Madrid", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const parts = fmt.formatToParts(now);
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[parts.find((p) => p.type === "weekday")?.value ?? "Mon"] ?? 1;
  const mins = Number(parts.find((p) => p.type === "hour")?.value ?? 0) * 60 + Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return slots.some((s) => s.d === wd && mins >= minutesOf(s.de) && mins < minutesOf(s.a));
}

/** Saludo: el del dueño (con {nombre} y {negocio}) o el estándar con su botName. */
export function greetingFor(tenant: Pick<ReceptionistTenant, "name" | "botName" | "botGreeting" | "vertical">, clientFirstName: string | null): string {
  const hi = clientFirstName ? `¡Hola ${clientFirstName}! 👋` : "¡Hola! 👋";
  if (tenant.botGreeting.trim()) {
    return tenant.botGreeting
      .replaceAll("{nombre}", clientFirstName || "")
      .replaceAll("{negocio}", tenant.name)
      .replace(/^\s+|\s+$/g, "");
  }
  // Ejemplo del propio sector: "quiero un corte", "quiero una cita"…
  const ej = verticalOf(tenant).key === "barberia" ? "quiero un corte el viernes" : "quiero una cita el viernes";
  return `${hi} Soy *${botNameOf(tenant)}*, la recepcionista de ${tenant.name}. Puedo ayudarte a:\n\n1️⃣ Reservar una cita\n2️⃣ Ver tus citas\n3️⃣ Cancelar o cambiar\n4️⃣ Horario y precios\n\nDime qué necesitas o escríbeme directamente (ej. "${ej}").`;
}

/** Página de privacidad a la que remite el aviso. POR CONFIRMAR: una por negocio. */
export const PRIVACY_URL = "https://recepzia.com/privacidad";

/**
 * Aviso del primer contacto (Reglamento de IA, art. 50, y RGPD, art. 13): que es
 * una IA, quién trata los datos, cómo hablar con una persona y cómo darse de
 * baja. Texto de `docs/legal/AVISO-IA-Y-PRIVACIDAD.md`, pendiente de asesor.
 * No empieza por "Soy …" para no confundirse con el saludo.
 */
export function aiNoticeFor(tenant: Pick<ReceptionistTenant, "name" | "botName" | "vertical">): string {
  const bot = botNameOf(tenant);
  return (
    `ℹ️ Te atiende *${bot}*, el asistente virtual con inteligencia artificial de ${tenant.name}.\n` +
    `Tus datos (nombre, teléfono y mensajes) los trata ${tenant.name} para gestionar tus citas, con la ayuda de Recepzia (Soluciones Internet S.L.). Más info y tus derechos: ${PRIVACY_URL}\n` +
    `Escribe *PERSONA* para hablar con alguien del equipo o *BAJA* si no quieres recordatorios.`
  );
}

/** Mensaje de cerrado: el del dueño o uno digno por defecto. */
export function closedMessageFor(tenant: Pick<ReceptionistTenant, "name" | "botName" | "botClosedMessage" | "vertical">): string {
  if (tenant.botClosedMessage.trim()) return tenant.botClosedMessage.trim();
  return `¡Hola! 👋 Soy ${botNameOf(tenant)}, de ${tenant.name}. Ahora mismo estamos fuera de horario de atención — he guardado tu mensaje y te respondemos en cuanto abramos. 🙌`;
}

/** ¿Se puede cancelar esta cita ya? (ventana del dueño; 0 = siempre). */
export function canCancelBooking(tenant: Pick<ReceptionistTenant, "cancelWindowHours">, bookingStartAt: Date, now = new Date()): boolean {
  if (!tenant.cancelWindowHours || tenant.cancelWindowHours <= 0) return true;
  return bookingStartAt.getTime() - now.getTime() >= tenant.cancelWindowHours * 3600_000;
}

/** Primer instante reservable según la antelación mínima del dueño. */
export function earliestBookableTime(tenant: Pick<ReceptionistTenant, "bookingMinLeadMin">, now = new Date()): number {
  return now.getTime() + Math.max(0, tenant.bookingMinLeadMin || 0) * 60_000;
}

/** Bloque de tono para el prompt de IA. El emoji es el del sector (💈 en barbería). */
export function toneInstruction(botTone: string, emoji = "💈"): string {
  if (botTone === "formal") return "Tono profesional y educado: trato de usted, sin emojis salvo confirmaciones, frases completas.";
  if (botTone === "neutro") return "Tono neutro y eficiente: tuteo, directo, sin emojis decorativos.";
  return `Tono cercano de WhatsApp: mensajes cortos, algún emoji (${emoji}✅), sin párrafos largos.`;
}
