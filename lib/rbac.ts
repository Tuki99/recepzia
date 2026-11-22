import { ROLE_ORDER, type Role } from "./constants";

export function hasRole(role: Role, min: Role): boolean {
  return ROLE_ORDER[role] >= ROLE_ORDER[min];
}

/** Capacidades por rol — fuente única para mostrar/ocultar acciones. */
export function can(role: Role) {
  return {
    seeAllBarbers: role === "owner" || role === "admin",
    manageBarbers: role === "owner" || role === "admin",
    manageServices: role === "owner" || role === "admin",
    seeRevenue: role === "owner" || role === "admin",
    editSettings: role === "owner" || role === "admin",
    pauseBot: role === "owner" || role === "admin",
    seeAudit: role === "owner" || role === "admin",
    seeFleet: role === "admin",
    manageBookings: true,
    seeOwnAgenda: true,
  };
}

// ---------- Permisos efectivos por tenant + rol (fase A1) ----------
// Única fuente para decidir qué puede el equipo: combina el rol con los
// flags que el dueño configura en Ajustes. Owner/admin siempre todo.
export interface TenantPermFlags {
  barberSeesRevenue: boolean;
  barberSeesAllCalendars: boolean;
  barberCanEditClients: boolean;
  barberCanManageOwnSchedule: boolean;
  barberCanCreateBookings: boolean;
  barberSeesClientPhones: boolean;
}

export function tenantPerms(tenant: TenantPermFlags, role: Role) {
  const ownerPlus = role === "owner" || role === "admin";
  return {
    seesRevenue: ownerPlus || tenant.barberSeesRevenue,
    seesAllCalendars: ownerPlus || tenant.barberSeesAllCalendars,
    canEditClients: ownerPlus || tenant.barberCanEditClients,
    canManageOwnSchedule: ownerPlus || tenant.barberCanManageOwnSchedule,
    canCreateBookings: ownerPlus || tenant.barberCanCreateBookings,
    seesPhones: ownerPlus || tenant.barberSeesClientPhones,
  };
}
