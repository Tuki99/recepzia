import { describe, it, expect } from "vitest";
import { ymdInTz, parseYmd, dayBoundsTz, addDaysYmd, mondayOfYmd, monthGridYmd, hourInTz } from "@/lib/dates";

const TZ = "Europe/Madrid";

describe("dayBoundsTz", () => {
  it("verano (CEST, UTC+2): medianoche de Madrid = 22:00Z del día anterior", () => {
    const { start, end } = dayBoundsTz("2026-07-16", TZ);
    expect(start.toISOString()).toBe("2026-07-15T22:00:00.000Z");
    expect(end.toISOString()).toBe("2026-07-16T22:00:00.000Z");
  });
  it("invierno (CET, UTC+1): medianoche = 23:00Z", () => {
    const { start } = dayBoundsTz("2026-01-10", TZ);
    expect(start.toISOString()).toBe("2026-01-09T23:00:00.000Z");
  });
});

describe("parseYmd", () => {
  it("acepta fechas reales", () => expect(parseYmd("2026-07-16")).toBe("2026-07-16"));
  for (const bad of ["2026-13-01", "2026-02-30", "x", "", undefined, "16-07-2026", "2026-7-16"]) {
    it(`rechaza ${JSON.stringify(bad)}`, () => expect(parseYmd(bad as string | undefined)).toBeNull());
  }
});

describe("addDaysYmd / mondayOfYmd / monthGridYmd", () => {
  it("cruza mes y año", () => {
    expect(addDaysYmd("2026-07-31", 1)).toBe("2026-08-01");
    expect(addDaysYmd("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysYmd("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("mondayOfYmd: un jueves → su lunes; un domingo → el lunes ANTERIOR", () => {
    expect(mondayOfYmd("2026-07-16")).toBe("2026-07-13"); // jueves
    expect(mondayOfYmd("2026-07-19")).toBe("2026-07-13"); // domingo
    expect(mondayOfYmd("2026-07-13")).toBe("2026-07-13"); // lunes
  });
  it("monthGridYmd: julio 2026 (empieza miércoles) → rejilla desde lunes 29-jun hasta domingo 2-ago", () => {
    const g = monthGridYmd("2026-07-16");
    expect(g.first).toBe("2026-07-01");
    expect(g.gridStart).toBe("2026-06-29");
    expect(g.gridEnd).toBe("2026-08-02");
  });
});

describe("ymdInTz / hourInTz", () => {
  it("un instante a las 23:30Z de verano es el día SIGUIENTE en Madrid (01:30)", () => {
    const d = new Date("2026-07-15T23:30:00.000Z");
    expect(ymdInTz(d, TZ)).toBe("2026-07-16");
    expect(hourInTz(d, TZ)).toBe(1.5);
  });
});
