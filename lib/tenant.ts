import "server-only";
import type { Tenant } from "@prisma/client";
import { prisma } from "./db";
import { verticalOf } from "./vertical";

export interface OpeningHour {
  d: number;
  open: string;
  close: string;
}

export async function getTenant(tenantId: string): Promise<Tenant | null> {
  try {
    return await prisma.tenant.findUnique({ where: { id: tenantId } });
  } catch {
    return null;
  }
}

/** Emoji del sector del negocio para los mensajes al cliente (💈, 🦷, 🐾…). */
export async function tenantEmoji(tenantId: string): Promise<string> {
  return verticalOf((await getTenant(tenantId)) ?? {}).emoji;
}

/** Branding/identidad por defecto (login, fallback, build sin BD). */
export const DEFAULT_BRAND = {
  name: "Recepzia",
  tagline: "Gestión inteligente",
  primaryColor: "#16324F",
  accentColor: "#E3B23E",
};

export function parseOpeningHours(json: string): OpeningHour[] {
  try {
    return JSON.parse(json) as OpeningHour[];
  } catch {
    return [];
  }
}
export function parseReminderHours(json: string): number[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [24, 2];
  } catch {
    return [24, 2];
  }
}
export function parseTemplates(json: string): Record<string, string> {
  try {
    return JSON.parse(json) as Record<string, string>;
  } catch {
    return {};
  }
}
