import { describe, it, expect } from "vitest";
import { isNewGenModel } from "@/lib/ai/llm";

describe("isNewGenModel", () => {
  it("Haiku 4.5 y anteriores no aceptan effort", () => {
    expect(isNewGenModel("claude-haiku-4-5-20251001")).toBe(false);
    expect(isNewGenModel("claude-haiku-4-5")).toBe(false);
    expect(isNewGenModel("claude-sonnet-4-6")).toBe(false);
  });
  it("Haiku 5.5, Sonnet/Opus 5.x y Fable sí", () => {
    expect(isNewGenModel("claude-haiku-5-5")).toBe(true);
    expect(isNewGenModel("claude-sonnet-5-5")).toBe(true);
    expect(isNewGenModel("claude-opus-5-5")).toBe(true);
    expect(isNewGenModel("claude-fable-5-2")).toBe(true);
  });
});
