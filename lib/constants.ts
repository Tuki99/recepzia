// Ruby — dominio: constantes, etiquetas y helpers puros (sin dependencias de servidor).

export type Role = "admin" | "owner" | "barber";
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";
export type BookingSource = "whatsapp" | "dashboard" | "walkin";
export type WaitlistStatus =
  | "waiting"
  | "offered"
  | "accepting" // transición efímera: "SÍ" reclamado, creando la cita (CAS anti doble-aceptación)
  | "filled"
  | "expired"
  | "cancelled";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  owner: "Propietario",
  barber: "Barbero",
};

// Jerarquía de roles (mayor = más permisos)
export const ROLE_ORDER: Record<Role, number> = { barber: 0, owner: 1, admin: 2 };

export const STATUS_META: Record<
  BookingStatus,
  { label: string; color: "success" | "warning" | "danger" | "muted" | "gold"; icon: string }
> = {
  pending: { label: "Sin confirmar", color: "warning", icon: "clock" },
  confirmed: { label: "Confirmada", color: "success", icon: "check" },
  completed: { label: "Terminada", color: "muted", icon: "check" },
  cancelled: { label: "Cancelada", color: "muted", icon: "x" },
  no_show: { label: "No vino", color: "danger", icon: "x" },
};

export const SOURCE_LABEL: Record<BookingSource, string> = {
  whatsapp: "WhatsApp",
  dashboard: "Panel",
  walkin: "Sin cita",
};

export const WEEKDAYS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
export const WEEKDAYS_ABBR = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
export const MONTHS_ABBR = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

// ---------- Helpers puros ----------
export function eur(cents: number): string {
  return (cents / 100).toLocaleString("es-ES", {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function minToHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function hhmmToMin(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Color/hue determinista a partir de un string (para avatares de clientes)
export function hueFromString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

export function greetingFor(hour: number): string {
  if (hour < 6) return "Buenas noches";
  if (hour < 13) return "Buenos días";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

export function fmtDateLong(d: Date): string {
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export function fmtDateShort(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS_ABBR[d.getMonth()]}`;
}

export function fmtTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

// Zonas horarias soportadas de extremo a extremo HOY. `lib/booking/slots.ts` es
// correcto para CUALQUIER zona (usa tenant.timezone), pero la vía IA
// (`lib/ai/tools.ts`), el reporting (`lib/queries.ts`) y los formateadores de
// arriba (fmtTime/fmtDateShort/WEEKDAYS) todavía asumen la TZ del proceso
// (= Europe/Madrid en Docker). Hasta hilar tenant.timezone por esos sitios
// (Fase C), NO dar de alta tenants fuera de esta lista (el onboarding self-serve
// debe validar con isSupportedTimezone).
export const SUPPORTED_TIMEZONES = ["Europe/Madrid"] as const;
export function isSupportedTimezone(tz: string): boolean {
  return (SUPPORTED_TIMEZONES as readonly string[]).includes(tz);
}

// ---------- Leads (prospección comercial de Recepzia) ----------
export type LeadTier = "A" | "B" | "C";
export type LeadStatus =
  | "nuevo"
  | "por_contactar"
  | "contactado"
  | "demo"
  | "propuesta"
  | "ganado"
  | "perdido"
  | "descartado";

export const LEAD_STATUS_FLOW: LeadStatus[] = [
  "nuevo", "por_contactar", "contactado", "demo", "propuesta", "ganado", "perdido", "descartado",
];

export const LEAD_STATUS_META: Record<
  LeadStatus,
  { label: string; color: "success" | "warning" | "danger" | "muted" | "gold" }
> = {
  nuevo: { label: "Nuevo", color: "muted" },
  por_contactar: { label: "Por contactar", color: "warning" },
  contactado: { label: "Contactado", color: "gold" },
  demo: { label: "Demo", color: "gold" },
  propuesta: { label: "Propuesta", color: "warning" },
  ganado: { label: "Ganado", color: "success" },
  perdido: { label: "Perdido", color: "danger" },
  descartado: { label: "Descartado", color: "muted" },
};

export const TIER_META: Record<LeadTier, { label: string; color: "success" | "gold" | "muted" }> = {
  A: { label: "A", color: "success" },
  B: { label: "B", color: "gold" },
  C: { label: "C", color: "muted" },
};

export const VERTICAL_LABEL: Record<string, string> = {
  barberia: "Barbería",
  peluqueria: "Peluquería",
  estetica: "Estética",
  unas: "Uñas",
  fisio: "Fisioterapia",
  dental: "Clínica dental",
  tatuaje: "Tatuajes",
  depilacion: "Depilación",
  spa: "Spa",
  peluqueria_canina: "Peluquería canina",
  otro: "Otro",
};
