import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  ctx: vi.fn(),
  setCore: vi.fn(async () => ({ ok: true, barberName: "Ana" })),
  exCore: vi.fn(async () => ({ ok: true, id: "ex1" })),
  rmCore: vi.fn(async () => ({ ok: true })),
  findEx: vi.fn(),
}));
vi.mock("@/lib/ctx", () => ({ getTenantContextStrict: m.ctx }));
vi.mock("@/lib/staff", () => ({ setBarberScheduleCore: m.setCore, upsertScheduleExceptionCore: m.exCore, removeScheduleExceptionCore: m.rmCore }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn(async () => {}) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { setBarberSchedule, upsertScheduleException, removeScheduleException } from "@/app/actions/staff";

const flags = { barberSeesRevenue: false, barberSeesAllCalendars: false, barberCanEditClients: false, barberCanCreateBookings: true, barberSeesClientPhones: false };
function ctxAs(role: string, barberId: string | null, canManageOwnSchedule: boolean) {
  m.ctx.mockResolvedValue({
    db: { scheduleException: { findFirst: m.findEx } },
    tenantId: "t1",
    tenant: { ...flags, barberCanManageOwnSchedule: canManageOwnSchedule },
    session: { role, barberId, email: "x@y" },
  });
}

beforeEach(() => vi.clearAllMocks());

describe("el barbero y su horario", () => {
  it("con permiso: cambia SU horario y apunta SUS días libres", async () => {
    ctxAs("barber", "b1", true);
    await setBarberSchedule("b1", []);
    await upsertScheduleException("b1", { date: "2026-12-01", type: "off" });
    expect(m.setCore).toHaveBeenCalledTimes(1);
    expect(m.exCore).toHaveBeenCalledTimes(1);
  });

  it("nunca el de un compañero ni el de toda la barbería", async () => {
    ctxAs("barber", "b1", true);
    await expect(setBarberSchedule("b2", [])).rejects.toThrow("forbidden");
    await expect(upsertScheduleException(null, { date: "2026-12-01" })).rejects.toThrow("forbidden");
    m.findEx.mockResolvedValue({ barberId: "b2" });
    await expect(removeScheduleException("ex-ajena")).rejects.toThrow("forbidden");
    expect(m.setCore).not.toHaveBeenCalled();
    expect(m.rmCore).not.toHaveBeenCalled();
  });

  it("sin el permiso del dueño, ni siquiera el suyo", async () => {
    ctxAs("barber", "b1", false);
    await expect(setBarberSchedule("b1", [])).rejects.toThrow("forbidden");
  });

  it("el dueño puede con todos", async () => {
    ctxAs("owner", null, false);
    await setBarberSchedule("b2", []);
    m.findEx.mockResolvedValue({ barberId: null });
    await removeScheduleException("ex-general");
    expect(m.setCore).toHaveBeenCalledTimes(1);
    expect(m.rmCore).toHaveBeenCalledTimes(1);
  });
});
