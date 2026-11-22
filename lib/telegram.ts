// Telegram del sistema: un solo bot (el de Recepzia) sirve para todo —
// alertas de sistema al admin, avisos de negocio a cada dueño vinculado,
// y el comando /status. Token y chat se configuran en /admin/settings.
import { getSetting } from "./settings";
import { prisma } from "./db";

const API = "https://api.telegram.org";

async function token(): Promise<string | undefined> {
  return getSetting("telegram.token");
}

export async function telegramConfigured(): Promise<boolean> {
  return !!(await token());
}

/** Llama a la API del bot. Devuelve el JSON de Telegram o lanza con el error. */
export async function tgApi(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const t = await token();
  if (!t) throw new Error("Telegram sin configurar (token en /admin/settings)");
  const res = await fetch(`${API}/bot${t}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json()) as { ok: boolean; description?: string; result?: unknown };
  if (!data.ok) throw new Error(data.description || `Telegram ${method} falló`);
  return data as unknown as Record<string, unknown>;
}

/** Envía un mensaje. No lanza: devuelve ok/error. */
export async function sendTelegram(chatId: string, text: string): Promise<{ ok: boolean; error?: string }> {
  try {
    await tgApi("sendMessage", { chat_id: chatId, text });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Aviso al chat del ADMIN del sistema (si está vinculado). */
export async function notifyAdmin(text: string): Promise<void> {
  const chat = await getSetting("telegram.chatId");
  if (!chat) return;
  await sendTelegram(chat, text).catch(() => {});
}

/** Aviso al dueño de un negocio (si vinculó su Telegram). Jamás lanza. */
export async function notifyTenant(tenantId: string, text: string): Promise<void> {
  try {
    const t = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { telegramChatId: true, name: true } });
    if (!t?.telegramChatId) return;
    await sendTelegram(t.telegramChatId, text);
  } catch {
    /* un fallo de aviso nunca rompe el flujo que lo origina */
  }
}

/** Registra el webhook del bot hacia el panel (idempotente). */
export async function ensureWebhook(baseUrl: string, secret: string): Promise<void> {
  await tgApi("setWebhook", {
    url: `${baseUrl}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
}
