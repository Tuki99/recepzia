/**
 * Paleta operacional de Recepzia.
 *
 * La identidad de la aplicación no depende de un color arbitrario de cada
 * negocio: mantiene el azul institucional y el oro como acento. Al leer
 * instalaciones antiguas convertimos los colores heredados a esta paleta para
 * que un rojo guardado no vuelva a entrar por una cita, un servicio o el equipo.
 */
export const BRAND_PRIMARY_OPTIONS = [
  { value: "#16324F", label: "Azul Recepzia" },
  { value: "#2C547E", label: "Azul profundo" },
  { value: "#4A6B8E", label: "Azul suave" },
] as const;

export const BRAND_ACCENT_OPTIONS = [
  { value: "#E3B23E", label: "Oro Recepzia" },
  { value: "#C8922A", label: "Oro sobrio" },
] as const;

export const OPERATIONAL_COLORS = [
  "#16324F",
  "#2C547E",
  "#4A6B8E",
  "#E3B23E",
] as const;

function canonical(value: string | undefined) {
  return value?.trim().toUpperCase() || "";
}

function pickAllowed(value: string | undefined, options: readonly { value: string }[], fallback: string) {
  const found = options.find((option) => option.value === canonical(value));
  return found?.value || fallback;
}

export function normalisePrimaryColor(value: string | undefined) {
  return pickAllowed(value, BRAND_PRIMARY_OPTIONS, BRAND_PRIMARY_OPTIONS[0].value);
}

export function normaliseAccentColor(value: string | undefined) {
  return pickAllowed(value, BRAND_ACCENT_OPTIONS, BRAND_ACCENT_OPTIONS[0].value);
}

/** Devuelve siempre una variante institucional para datos visuales existentes. */
export function operationalColor(value: string | undefined) {
  const current = canonical(value);
  const existing = OPERATIONAL_COLORS.find((option) => option === current);
  if (existing) return existing;

  // Reparto determinista: conserva contraste entre profesionales sin aceptar
  // colores fuera de la identidad corporativa.
  const hash = [...current].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  return OPERATIONAL_COLORS[hash % OPERATIONAL_COLORS.length];
}
