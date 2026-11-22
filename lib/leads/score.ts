// Ruby — puntuación de leads (encaje con el producto). Fuente única, sin dependencias de servidor.
import type { LeadTier } from "../constants";

export interface LeadSignals {
  hasOnlineBooking?: boolean;
  bookingSystem?: string;
  igActive?: boolean;
  igFollowers?: number | null;
  hasWhatsapp?: boolean;
  phone?: string;
  sizeEstimate?: number | null;
  singleLocation?: boolean;
  googleReviews?: number | null;
  googleRating?: number | null;
  saturated?: boolean; // comentarios "¿hay hueco?", respuesta lenta a DMs, etc.
  usesAiReceptionist?: boolean;
  isChain?: boolean;
}

export interface LeadScore {
  score: number;
  tier: LeadTier;
  disqualified: boolean;
}

/**
 * Criterio orientado a llegar antes a la 1ª venta:
 *  +30 sin reserva online (dolor núcleo de Ruby)
 *  +20 Instagram activo / recibe DMs
 *  +15 WhatsApp o teléfono en uso
 *  +15 pyme pequeña (1 local, <=6 empleados)
 *  +20 volumen/reseñas en Google (>=50 reseñas y rating >=4.0)
 *  +10 bonus de saturación (dolor agudo)
 * Descartar: usa ya bot/recepcionista IA, cadena con central, o sin canal de contacto.
 */
export interface ScoreItem {
  label: string;
  points: number;
  active: boolean;
}

/** Desglose del score para explicarlo en la ficha del lead. */
export function scoreBreakdown(s: LeadSignals): ScoreItem[] {
  return [
    { label: "Sin reserva online", points: 30, active: s.hasOnlineBooking === false },
    { label: "Instagram activo", points: 20, active: !!s.igActive },
    { label: "WhatsApp / teléfono", points: 15, active: !!(s.hasWhatsapp || (s.phone && s.phone.length > 0)) },
    { label: "Pyme pequeña (≤6, 1 local)", points: 15, active: (s.sizeEstimate ?? 99) <= 6 && (s.singleLocation ?? true) },
    { label: "Volumen/reseñas en Google", points: 20, active: (s.googleReviews ?? 0) >= 50 && (s.googleRating ?? 0) >= 4.0 },
    { label: "Señales de saturación", points: 10, active: !!s.saturated },
  ];
}

export function scoreLead(s: LeadSignals): LeadScore {
  if (s.usesAiReceptionist || s.isChain || (!s.phone && !s.hasWhatsapp && !s.igActive)) {
    return { score: 0, tier: "C", disqualified: true };
  }
  let score = 0;
  if (s.hasOnlineBooking === false) score += 30;
  if (s.igActive) score += 20;
  if (s.hasWhatsapp || (s.phone && s.phone.length > 0)) score += 15;
  if ((s.sizeEstimate ?? 99) <= 6 && (s.singleLocation ?? true)) score += 15;
  if ((s.googleReviews ?? 0) >= 50 && (s.googleRating ?? 0) >= 4.0) score += 20;
  if (s.saturated) score += 10;
  if (score > 100) score = 100;
  const tier: LeadTier = score >= 70 ? "A" : score >= 50 ? "B" : "C";
  return { score, tier, disqualified: false };
}
