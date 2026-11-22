import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { tenantPerms } from "@/lib/rbac";
import {
  clientSearchWhere,
  presentClientPhone,
  waitlistBookingInitial,
} from "@/lib/client-privacy";

const SENTINEL = "+34698765432";
const tenantFlags = {
  barberSeesRevenue: false,
  barberSeesAllCalendars: false,
  barberCanEditClients: false,
  barberCanManageOwnSchedule: false,
  barberCanCreateBookings: true,
  barberSeesClientPhones: false,
};

describe("presentación del teléfono por permiso", () => {
  it("owner y admin siempre ven el teléfono; barber obedece el flag", () => {
    expect(
      presentClientPhone(
        SENTINEL,
        tenantPerms(tenantFlags, "owner").seesPhones
      )
    ).toBe(SENTINEL);
    expect(
      presentClientPhone(
        SENTINEL,
        tenantPerms(tenantFlags, "admin").seesPhones
      )
    ).toBe(SENTINEL);
    expect(
      presentClientPhone(
        SENTINEL,
        tenantPerms(
          { ...tenantFlags, barberSeesClientPhones: true },
          "barber"
        ).seesPhones
      )
    ).toBe(SENTINEL);
    expect(
      presentClientPhone(
        SENTINEL,
        tenantPerms(tenantFlags, "barber").seesPhones
      )
    ).toBe("··········32");
  });

  it("otros permisos del barber no alteran la privacidad del teléfono", () => {
    for (const canEditClients of [false, true]) {
      for (const canCreateBookings of [false, true]) {
        const seesPhones = tenantPerms(
          {
            ...tenantFlags,
            barberCanEditClients: canEditClients,
            barberCanCreateBookings: canCreateBookings,
          },
          "barber"
        ).seesPhones;
        const presented = presentClientPhone(SENTINEL, seesPhones);
        expect(presented).toBe("··········32");
        expect(presented).not.toContain("6987654");
      }
    }
  });
});

describe("fronteras que no deben convertirse en oráculos", () => {
  it("sin permiso busca sólo por nombre; con permiso permite teléfono", () => {
    const hidden = clientSearchWhere("698765432", false);
    expect(hidden).toEqual({ name: { contains: "698765432" } });
    expect(JSON.stringify(hidden)).not.toContain("phone");

    const visible = clientSearchWhere("698765432", true);
    expect(JSON.stringify(visible)).toContain("phone");
  });

  it("la precarga desde waitlist nunca serializa el teléfono", () => {
    const row = {
      serviceId: "service-1",
      barberId: "barber-1",
      client: {
        id: "client-1",
        name: "Cliente prueba",
        phone: SENTINEL,
      },
    };

    const initial = waitlistBookingInitial(row);
    expect(initial).toEqual({
      serviceId: "service-1",
      barberId: "barber-1",
      clientId: "client-1",
      clientName: "Cliente prueba",
    });
    expect(JSON.stringify(initial)).not.toContain(SENTINEL);
    expect(initial).not.toHaveProperty("clientPhone");
  });
});

describe("uso obligatorio en las superficies críticas", () => {
  it("ficha, buscadores y precarga usan la frontera centralizada", () => {
    const detail = readFileSync(
      resolve(__dirname, "../app/dashboard/clients/[id]/page.tsx"),
      "utf8"
    );
    const clients = readFileSync(
      resolve(__dirname, "../app/dashboard/clients/page.tsx"),
      "utf8"
    );
    const search = readFileSync(
      resolve(__dirname, "../app/api/search/route.ts"),
      "utf8"
    );
    const waitlistNewBooking = readFileSync(
      resolve(__dirname, "../app/dashboard/bookings/new/page.tsx"),
      "utf8"
    );
    const newBookingForm = readFileSync(
      resolve(__dirname, "../components/bookings/NewBookingForm.tsx"),
      "utf8"
    );

    expect(detail).toContain("presentClientPhone");
    expect(detail).not.toContain("sub={`${client.phone}");
    expect(clients).toContain("clientSearchWhere");
    expect(search).toContain("clientSearchWhere");
    expect(waitlistNewBooking).toContain("waitlistBookingInitial");
    expect(waitlistNewBooking).toContain("canManageWaitlist");
    expect(waitlistNewBooking).toContain('status: { in: ["waiting", "offered"] }');
    expect(waitlistNewBooking).not.toContain("clientPhone: wlRow.client.phone");
    expect(newBookingForm).not.toContain("clientPhone?:");
    expect(newBookingForm).not.toContain("initial?.clientPhone");
  });
});
