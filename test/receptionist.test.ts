import { describe, it, expect } from "vitest";
import { parseBotSchedule, isBotOpen, greetingFor, closedMessageFor, canCancelBooking, earliestBookableTime } from "../lib/receptionist";

describe("recepcionista configurable", () => {
  it("parseBotSchedule tolera basura y valida franjas", () => {
    expect(parseBotSchedule("")).toEqual([]);
    expect(parseBotSchedule("no json")).toEqual([]);
    expect(parseBotSchedule('[{"d":1,"de":"09:00","a":"20:00"},{"d":9,"de":"x","a":"y"}]')).toEqual([{ d: 1, de: "09:00", a: "20:00" }]);
  });

  it("isBotOpen: sin horario 24/7; con horario respeta franja y TZ", () => {
    expect(isBotOpen({ botSchedule: "", timezone: "Europe/Madrid" })).toBe(true);
    // lunes 10:00 Madrid = lunes 09:00 UTC (verano) → abierto L 09-20
    const lunes10 = new Date("2026-07-20T08:00:00Z"); // 10:00 Madrid CEST
    const sched = '[{"d":1,"de":"09:00","a":"20:00"}]';
    expect(isBotOpen({ botSchedule: sched, timezone: "Europe/Madrid" }, lunes10)).toBe(true);
    const lunes22 = new Date("2026-07-20T20:30:00Z"); // 22:30 Madrid
    expect(isBotOpen({ botSchedule: sched, timezone: "Europe/Madrid" }, lunes22)).toBe(false);
    const domingo = new Date("2026-07-19T10:00:00Z");
    expect(isBotOpen({ botSchedule: sched, timezone: "Europe/Madrid" }, domingo)).toBe(false);
  });

  it("greetingFor: custom con variables o estándar con botName", () => {
    const t = { name: "Klasse", botName: "Marta", botGreeting: "" };
    expect(greetingFor(t, "Pablo")).toContain("Soy *Marta*");
    expect(greetingFor(t, "Pablo")).toContain("¡Hola Pablo!");
    const custom = { ...t, botGreeting: "Bienvenido a {negocio}, {nombre}. ¿Qué necesitas?" };
    expect(greetingFor(custom, "Pablo")).toBe("Bienvenido a Klasse, Pablo. ¿Qué necesitas?");
  });

  it("closedMessageFor: custom o default con nombre", () => {
    expect(closedMessageFor({ name: "Klasse", botName: "Marta", botClosedMessage: "" })).toContain("Marta");
    expect(closedMessageFor({ name: "K", botName: "R", botClosedMessage: "Cerrado, majo." })).toBe("Cerrado, majo.");
  });

  it("canCancelBooking respeta la ventana", () => {
    const now = new Date("2026-07-20T10:00:00Z");
    const en3h = new Date("2026-07-20T13:00:00Z");
    expect(canCancelBooking({ cancelWindowHours: 0 }, en3h, now)).toBe(true);
    expect(canCancelBooking({ cancelWindowHours: 2 }, en3h, now)).toBe(true);
    expect(canCancelBooking({ cancelWindowHours: 4 }, en3h, now)).toBe(false);
  });

  it("earliestBookableTime aplica la antelación", () => {
    const now = new Date("2026-07-20T10:00:00Z");
    expect(earliestBookableTime({ bookingMinLeadMin: 0 }, now)).toBe(now.getTime());
    expect(earliestBookableTime({ bookingMinLeadMin: 60 }, now)).toBe(now.getTime() + 3600_000);
  });
});
