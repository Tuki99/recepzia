import { normalizePhone } from "./phone";
import type { Prisma } from "@prisma/client";
import type { Role } from "./constants";

/**
 * Un barbero sin acceso a la agenda global sólo puede descubrir clientes con
 * los que ya tiene una cita propia. Centralizarlo evita que una búsqueda por
 * nombre o una URL de ficha se convierta en un directorio del negocio.
 */
export function isOwnAgendaBarber(role: Role, seesAllCalendars: boolean): boolean {
  return role === "barber" && !seesAllCalendars;
}

/** Filtro Prisma reutilizable para listas, buscadores y fichas de clientes. */
export function clientAgendaScope(
  role: Role,
  seesAllCalendars: boolean,
  barberId?: string | null
): Prisma.ClientWhereInput {
  if (!isOwnAgendaBarber(role, seesAllCalendars)) return {};
  // Un usuario barbero sin perfil vinculado no debe ver la cartera completa.
  return { bookings: { some: { barberId: barberId || "__sin_vincular__" } } };
}

/** Presenta como máximo los dos últimos caracteres si el rol no ve teléfonos. */
export function presentClientPhone(phone: string, seesPhones: boolean): string {
  if (seesPhones) return phone;
  const chars = Array.from(phone);
  const visible = chars.slice(-2).join("");
  return "·".repeat(Math.max(0, chars.length - 2)) + visible;
}

/**
 * Cierra el oráculo teléfono→identidad: sin permiso, el teléfono ni siquiera
 * forma parte del WHERE, aunque la respuesta ya estuviera enmascarada.
 */
export function clientSearchWhere(query: string, seesPhones: boolean) {
  const byName = { name: { contains: query } };
  if (!seesPhones) return byName;
  const normalized = normalizePhone(query);
  return {
    OR: [byName, { phone: { contains: normalized || query } }],
  };
}

/**
 * DTO mínimo para crear una reserva desde waitlist. Acepta sólo identidad y
 * relaciones necesarias; nunca serializa el teléfono al Client Component.
 */
export function waitlistBookingInitial(row: {
  serviceId: string;
  barberId: string | null;
  client: { id: string; name: string };
}) {
  return {
    serviceId: row.serviceId,
    barberId: row.barberId ?? undefined,
    clientId: row.client.id,
    clientName: row.client.name,
  };
}
