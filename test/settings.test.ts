import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "../lib/db";
import { getSetting, setSetting, settingSync, settingStatus, effectiveBotDailyLimit, _clearSettingsCache, invalidateSettingsSnapshot } from "../lib/settings";

beforeEach(() => { _clearSettingsCache(); invalidateSettingsSnapshot(); });

describe("settings del sistema", () => {
  it("roundtrip: escribe y lee; sin fila cae a env/fallback", async () => {
    await setSetting("ai.bot.model", "claude-test-model", "test");
    expect(await getSetting("ai.bot.model")).toBe("claude-test-model");
    await setSetting("ai.bot.model", "", "test"); // vaciar → fallback
    const fromEnvOrFallback = await getSetting("ai.bot.model", "def");
    expect([process.env.RUBY_BOT_MODEL, "def"]).toContain(fromEnvOrFallback);
  });

  it("las claves API se guardan CIFRADAS pero se leen en claro", async () => {
    await setSetting("ai.key.openai", "sk-test-abc123", "test");
    const row = await prisma.systemSetting.findUnique({ where: { key: "ai.key.openai" } });
    expect(row?.value.startsWith("enc:v1:")).toBe(true);
    expect(row?.value).not.toContain("sk-test-abc123");
    expect(await getSetting("ai.key.openai")).toBe("sk-test-abc123");
    const st = await settingStatus("ai.key.openai");
    expect(st.source).toBe("panel");
    expect(st.hint).toBe("…c123");
    await setSetting("ai.key.openai", "", "test");
  });

  it("clave desconocida → setSetting lanza", async () => {
    await expect(setSetting("no.existe", "x", "test")).rejects.toThrow();
  });

  it("settingSync refresca en background y sirve el valor del panel", async () => {
    await setSetting("ai.bot.provider", "anthropic", "test");
    settingSync("ai.bot.provider"); // dispara refresh
    await new Promise((r) => setTimeout(r, 120));
    expect(settingSync("ai.bot.provider")).toBe("anthropic");
    await setSetting("ai.bot.provider", "", "test");
  });

  it("effectiveBotDailyLimit: tenant → global → default", async () => {
    expect(await effectiveBotDailyLimit({ botDailyLimit: 50 })).toBe(50);
    await setSetting("ai.bot.dailyLimit", "77", "test");
    expect(await effectiveBotDailyLimit({ botDailyLimit: null })).toBe(77);
    await setSetting("ai.bot.dailyLimit", "", "test");
    _clearSettingsCache();
    const d = await effectiveBotDailyLimit({ botDailyLimit: null });
    expect(d).toBeGreaterThan(0);
  });
});

it("con caché caliente, un secreto sigue devolviéndose DESCIFRADO (regresión del enc:v1 cacheado)", async () => {
  await setSetting("telegram.token", "123456:ABCDEF", "test");
  const primera = await getSetting("telegram.token");
  const segunda = await getSetting("telegram.token"); // cache hit
  expect(primera).toBe("123456:ABCDEF");
  expect(segunda).toBe("123456:ABCDEF");
  expect(segunda.startsWith("enc:v1:")).toBe(false);
});
