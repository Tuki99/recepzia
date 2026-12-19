// Configuración global editable desde el panel, con FALLBACK a variables de
// entorno: si la clave no está en BD (o la BD falla), manda el entorno — el
// arranque nunca depende de esta tabla. Valores sensibles cifrados (enc:v1).
import { prisma } from "./db";
import { encryptSecret, decryptSecret } from "./crypto";

// Claves soportadas y su variable de entorno equivalente.
export const SETTING_ENV: Record<string, string> = {
  "ai.bot.provider": "RUBY_BOT_PROVIDER",
  "ai.bot.model": "RUBY_BOT_MODEL",
  // Probar un modelo nuevo solo en algunos negocios (slugs separados por comas)
  "ai.bot.testModel": "RUBY_BOT_TEST_MODEL",
  "ai.bot.effort": "RUBY_BOT_EFFORT",
  "ai.bot.testTenants": "RUBY_BOT_TEST_TENANTS",
  "ai.assistant.provider": "LLM_PROVIDER",
  "ai.assistant.model": "RUBY_ASSISTANT_MODEL",
  "ai.bot.dailyLimit": "RUBY_BOT_DAILY_LIMIT",
  "ai.transcribe.model": "RUBY_TRANSCRIBE_MODEL",
  "ai.cost.inputPerMTok": "RUBY_AI_COST_INPUT",
  "ai.cost.outputPerMTok": "RUBY_AI_COST_OUTPUT",
  "ai.cost.cachePerMTok": "RUBY_AI_COST_CACHE",
  "wa.cost.utility": "RUBY_WA_COST_UTILITY",
  "wa.cost.marketing": "RUBY_WA_COST_MARKETING",
  "billing.trialDays": "RUBY_TRIAL_DAYS",
  // Demo por sector: slug del negocio que tiene conectado el número de la demo
  "demo.hubTenant": "RECEPZIA_DEMO_HUB",
  "ai.key.anthropic": "ANTHROPIC_API_KEY",
  "ai.key.openai": "OPENAI_API_KEY",
  "smtp.host": "SMTP_HOST",
  "smtp.port": "SMTP_PORT",
  "smtp.user": "SMTP_USER",
  "smtp.pass": "SMTP_PASS",
  "smtp.from": "SMTP_FROM",
  "telegram.token": "TELEGRAM_BOT_TOKEN",
  "telegram.chatId": "TELEGRAM_ADMIN_CHAT",
  "telegram.webhookSecret": "TELEGRAM_WEBHOOK_SECRET",
  "telegram.adminLinkCode": "TELEGRAM_ADMIN_LINK_CODE",
};

/** Claves cuyo valor se cifra en BD y nunca se muestra entero. */
export const SECRET_SETTINGS = new Set(["ai.key.anthropic", "ai.key.openai", "smtp.pass", "telegram.token", "telegram.webhookSecret"]);

type CacheEntry = { value: string | null; at: number };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 30_000;

/** Solo para tests. */
export function _clearSettingsCache() {
  cache.clear();
}

/** Valor efectivo: BD (si existe) → env → fallback. Nunca lanza.
 * El caché guarda el valor YA DESCIFRADO: cachear el cifrado hacía que las
 * lecturas con caché caliente devolvieran `enc:v1:…` en vez del secreto. */
export async function getSetting(key: string, fallback = ""): Promise<string> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return hit.value ?? process.env[SETTING_ENV[key] || ""] ?? fallback;
  }
  let plain: string | null = null;
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    if (row && row.value !== "") {
      plain = SECRET_SETTINGS.has(key) ? decryptSecret(row.value) : row.value;
    }
  } catch {
    plain = null; // BD caída o secreto ilegible → env manda
  }
  cache.set(key, { value: plain, at: Date.now() });
  return plain ?? process.env[SETTING_ENV[key] || ""] ?? fallback;
}

/** Escribe (o borra con "") un valor. Cifra las claves sensibles. */
export async function setSetting(key: string, value: string, actor: string): Promise<void> {
  if (!(key in SETTING_ENV)) throw new Error(`Clave de configuración desconocida: ${key}`);
  const stored = value === "" ? "" : SECRET_SETTINGS.has(key) ? encryptSecret(value) : value;
  await prisma.systemSetting.upsert({
    where: { key },
    update: { value: stored, updatedBy: actor },
    create: { key, value: stored, updatedBy: actor },
  });
  cache.delete(key);
  invalidateSettingsSnapshot();
}

/** Estado para el panel: de dónde sale el valor y una pista no sensible. */
export async function settingStatus(key: string): Promise<{ source: "panel" | "env" | "none"; hint: string }> {
  let stored: string | null = null;
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    stored = row && row.value !== "" ? row.value : null;
  } catch { /* env manda */ }
  const env = process.env[SETTING_ENV[key] || ""] || "";
  if (stored !== null) {
    const plain = SECRET_SETTINGS.has(key) ? decryptSecret(stored) : stored;
    return { source: "panel", hint: SECRET_SETTINGS.has(key) ? `…${plain.slice(-4)}` : plain };
  }
  if (env) return { source: "env", hint: SECRET_SETTINGS.has(key) ? `…${env.slice(-4)}` : env };
  return { source: "none", hint: "" };
}

// ---------- Snapshot síncrono ----------
// Muchos consumidores (selección de proveedor IA, límites) son funciones
// síncronas llamadas en caliente. Mantienen este snapshot que se refresca en
// background; hasta el primer refresh (o si la BD falla), manda el entorno.
let snapshot: Record<string, string> = {};
let lastRefresh = 0;
let refreshing = false;

function maybeRefresh() {
  if (refreshing || Date.now() - lastRefresh < TTL_MS) return;
  refreshing = true;
  prisma.systemSetting
    .findMany()
    .then((rows) => { snapshot = Object.fromEntries(rows.map((r) => [r.key, r.value])); })
    .catch(() => { /* BD caída → snapshot previo/env */ })
    .finally(() => { lastRefresh = Date.now(); refreshing = false; });
}

/** Valor efectivo SÍNCRONO: snapshot BD → env → undefined. */
export function settingSync(key: string): string | undefined {
  maybeRefresh();
  const stored = snapshot[key];
  if (stored != null && stored !== "") {
    try { return SECRET_SETTINGS.has(key) ? decryptSecret(stored) : stored; } catch { /* clave rota → env */ }
  }
  return process.env[SETTING_ENV[key] || ""] || undefined;
}

/** Fuerza el próximo refresh (tras escribir desde el panel). */
export function invalidateSettingsSnapshot() {
  lastRefresh = 0;
}

/** Límite diario de IA efectivo para un tenant: suyo → global → env → 200. */
export async function effectiveBotDailyLimit(tenant: { botDailyLimit: number | null }): Promise<number> {
  if (tenant.botDailyLimit != null && tenant.botDailyLimit >= 0) return tenant.botDailyLimit;
  const global = await getSetting("ai.bot.dailyLimit", "");
  const n = parseInt(global, 10);
  return Number.isFinite(n) && n >= 0 ? n : 200;
}
