// Marca por subdominio (multisector): una sola app sirve gala.recepzia.com,
// dana.recepzia.com, etc. Fuera del panel (login, recuperar contraseña) la
// marca sale del Host contra la lista cerrada de vertical.ts; dentro del panel
// sale siempre del negocio del usuario. Helpers puros, sin acceso a BD.
import { ROOT_DOMAIN, assistantNameFor, hostForVertical, verticalForHost } from "./vertical";

export interface HostBrand {
  /** Clave del sector, o null si el host no es de un sector (marca neutra). */
  vertical: string | null;
  /** Nombre del asistente del sector, o "Recepzia" con la marca neutra. */
  assistantName: string;
  /** "Clínica dental"; vacío con la marca neutra. */
  sectorLabel: string;
  emoji: string;
  /** Título de la pestaña: "Dana · Recepzia" o "Recepzia". */
  title: string;
}

export const NEUTRAL_BRAND: HostBrand = {
  vertical: null,
  assistantName: "Recepzia",
  sectorLabel: "",
  emoji: "",
  title: "Recepzia",
};

/** Marca para un Host. Un host desconocido (o falsificado) da la marca neutra. */
export function brandForHost(host?: string | null): HostBrand {
  const v = verticalForHost(host);
  if (!v) return NEUTRAL_BRAND;
  const assistantName = assistantNameFor(v.key);
  return { vertical: v.key, assistantName, sectorLabel: v.label, emoji: v.emoji, title: `${assistantName} · Recepzia` };
}

function isOwnDomain(url: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return h === ROOT_DOMAIN || h.endsWith("." + ROOT_DOMAIN);
  } catch {
    return false;
  }
}

/**
 * Origen del enlace de recuperar contraseña. Nunca usa el Host de la petición.
 * - PUBLIC_BASE_URL fuera de recepzia.com (desarrollo, pruebas): se respeta.
 * - Usuario de un negocio: el subdominio de su sector (dana.recepzia.com).
 * - Sin negocio (admin): PUBLIC_BASE_URL o ruby.recepzia.com.
 */
export function recoveryOrigin(vertical: string | null, publicBaseUrl?: string | null): string {
  const base = publicBaseUrl?.trim() || "";
  if (base && !isOwnDomain(base)) return base;
  if (vertical) return `https://${hostForVertical(vertical)}`;
  return base || `https://${hostForVertical("barberia")}`;
}
