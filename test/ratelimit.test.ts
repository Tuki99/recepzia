import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit, clientIp, _resetRateLimit } from "../lib/ratelimit";

beforeEach(() => _resetRateLimit());

describe("ratelimit", () => {
  it("permite hasta max en la ventana y frena el exceso", () => {
    for (let i = 0; i < 5; i++) expect(rateLimit("k", 5, 60_000).ok).toBe(true);
    const denied = rateLimit("k", 5, 60_000);
    expect(denied.ok).toBe(false);
    expect(denied.retryAfterS).toBeGreaterThan(0);
  });

  it("claves distintas no se afectan", () => {
    for (let i = 0; i < 5; i++) rateLimit("a", 5, 60_000);
    expect(rateLimit("a", 5, 60_000).ok).toBe(false);
    expect(rateLimit("b", 5, 60_000).ok).toBe(true);
  });

  it("clientIp toma la primera IP de x-forwarded-for", () => {
    const h = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" });
    expect(clientIp(h)).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
