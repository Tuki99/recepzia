import { describe, it, expect } from "vitest";
import { tenantPerms } from "../lib/rbac";

const off = { barberSeesRevenue: false, barberSeesAllCalendars: false, barberCanEditClients: false, barberCanManageOwnSchedule: false, barberCanCreateBookings: true, barberSeesClientPhones: true };

describe("tenantPerms", () => {
  it("owner y admin siempre todo", () => {
    for (const role of ["owner", "admin"] as const) {
      const p = tenantPerms(off, role);
      expect(Object.values(p).every(Boolean)).toBe(true);
    }
  });
  it("barber con flags por defecto: solo crear citas y ver teléfonos", () => {
    const p = tenantPerms(off, "barber");
    expect(p.seesRevenue).toBe(false);
    expect(p.seesAllCalendars).toBe(false);
    expect(p.canEditClients).toBe(false);
    expect(p.canManageOwnSchedule).toBe(false);
    expect(p.canCreateBookings).toBe(true);
    expect(p.seesPhones).toBe(true);
  });
  it("cada flag abre exactamente su permiso al barber", () => {
    expect(tenantPerms({ ...off, barberSeesRevenue: true }, "barber").seesRevenue).toBe(true);
    expect(tenantPerms({ ...off, barberSeesAllCalendars: true }, "barber").seesAllCalendars).toBe(true);
    expect(tenantPerms({ ...off, barberCanEditClients: true }, "barber").canEditClients).toBe(true);
    expect(tenantPerms({ ...off, barberCanCreateBookings: false }, "barber").canCreateBookings).toBe(false);
    expect(tenantPerms({ ...off, barberSeesClientPhones: false }, "barber").seesPhones).toBe(false);
  });
});
