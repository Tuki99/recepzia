import { describe, it, expect, vi, afterEach } from "vitest";
import { seedDatabase } from "../lib/seed-data";

afterEach(() => vi.unstubAllEnvs());

describe("seed-guard", () => {
  it("seedDatabase lanza en producción sin FORCE_SEED (antes de tocar la BD)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FORCE_SEED", "");
    await expect(seedDatabase()).rejects.toThrow(/bloqueado/);
  });
});
