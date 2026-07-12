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
