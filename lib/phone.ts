import { parsePhoneNumber } from "libphonenumber-js";
import type { CountryCode } from "libphonenumber-js";

/**
 * Normaliza un teléfono a E.164 (ej. "600 11 12 22" y "+34600111222" son el
 * MISMO cliente). Sin esto, el mismo número tecleado por el staff en el panel
 * (con espacios/prefijo) y el que llega vía WhatsApp (E.164 puro) creaban dos
 * fichas de cliente distintas — historial/puntos/visitas partidos en dos.
 * Región por defecto ES (mercado actual); si el string ya trae "+" se respeta
 * su propia región. Si no es parseable como teléfono, se devuelve TAL CUAL
 * (nunca se pierde el dato de entrada, aunque no se pueda canonicalizar).
 */
export function normalizePhone(raw: string, defaultCountry: CountryCode = "ES"): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return trimmed;
  try {
    return parsePhoneNumber(trimmed, defaultCountry).number;
  } catch {
    return trimmed;
  }
}
