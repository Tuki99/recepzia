// Ruby — driver de WhatsApp NO OFICIAL (Baileys). Conecta como la propia cuenta
// del número escaneando un QR. SIN Meta, SIN webhook público. Riesgo: va contra
// los términos de WhatsApp (posible baneo del número). Conmutable por tenant.
//
// Nota de arquitectura: la sesión vive EN MEMORIA del proceso (singleton global),
// así que requiere un servidor de instancia única (next start). En serverless o
// multi-instancia no funcionaría. Estado de auth persistido en .wa-sessions/<tenant>.
import "server-only";
import { prisma } from "../db";
import { handleIncomingMessage } from "../bot/engine";

type Status = "disconnected" | "connecting" | "qr" | "connected";
interface Conn {
  sock: unknown;
  qr: string | null; // data URL de la imagen QR
  status: Status;
  startedAt: number;
}

const g = globalThis as unknown as { __rubyBaileys?: Map<string, Conn> };
const conns: Map<string, Conn> = g.__rubyBaileys ?? (g.__rubyBaileys = new Map());

export function getStatus(tenantId: string): { status: Status; qr: string | null } {
  const c = conns.get(tenantId);
  return { status: c?.status ?? "disconnected", qr: c?.qr ?? null };
}

async function setConnected(tenantId: string, val: boolean) {
  try {
    await prisma.tenant.update({ where: { id: tenantId }, data: { waConnected: val } });
  } catch {}
}

export async function connectTenant(tenantId: string): Promise<{ status: Status; qr: string | null }> {
  const existing = conns.get(tenantId);
  if (existing && (existing.status === "connected" || existing.status === "connecting" || existing.status === "qr")) {
    return getStatus(tenantId);
  }

  const baileys = (await import("@whiskeysockets/baileys")) as unknown as {
    default: (opts: unknown) => unknown;
    useMultiFileAuthState: (dir: string) => Promise<{ state: unknown; saveCreds: () => Promise<void> }>;
    DisconnectReason: Record<string, number>;
    fetchLatestBaileysVersion?: () => Promise<{ version: number[] }>;
  };
  const makeWASocket = baileys.default;
  const { useMultiFileAuthState, DisconnectReason } = baileys;
  const QRCode = await import("qrcode");
  const pino = (await import("pino")).default;

  let version: number[] | undefined;
  try { version = (await baileys.fetchLatestBaileysVersion?.())?.version; } catch {}

  const { state, saveCreds } = await useMultiFileAuthState(`.wa-sessions/${tenantId}`);
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: "silent" }), browser: ["Ruby", "Chrome", "1.0"] }) as {
    ev: { on: (e: string, cb: (a: unknown) => void) => void };
    sendMessage: (jid: string, content: unknown) => Promise<unknown>;
  };

  const conn: Conn = { sock, qr: null, status: "connecting", startedAt: Date.now() };
  conns.set(tenantId, conn);

  sock.ev.on("creds.update", () => { saveCreds().catch(() => {}); });

  sock.ev.on("connection.update", async (u: unknown) => {
    const up = u as { qr?: string; connection?: string; lastDisconnect?: { error?: { output?: { statusCode?: number } } } };
    if (up.qr) {
      try { conn.qr = await QRCode.toDataURL(up.qr); conn.status = "qr"; } catch {}
    }
    if (up.connection === "open") {
      conn.status = "connected"; conn.qr = null;
      await setConnected(tenantId, true);
    }
    if (up.connection === "close") {
      const code = up.lastDisconnect?.error?.output?.statusCode;
      conn.status = "disconnected";
      conns.delete(tenantId);
      // 401 loggedOut / 500 badSession → sesión inservible: limpiar y NO reconectar
      if (code === DisconnectReason.loggedOut || code === 500) {
        const fs = await import("fs/promises");
        await fs.rm(`.wa-sessions/${tenantId}`, { recursive: true, force: true }).catch(() => {});
        await setConnected(tenantId, false);
      } else if (code === DisconnectReason.restartRequired || code === 408 || code === 428 || code === 515) {
        // transitorio o post-emparejamiento → reconectar
        setTimeout(() => { connectTenant(tenantId).catch(() => {}); }, 2500);
      } else {
        await setConnected(tenantId, false);
      }
    }
  });

  sock.ev.on("messages.upsert", async (m: unknown) => {
    const evt = m as { messages?: { key?: { fromMe?: boolean; remoteJid?: string }; message?: { conversation?: string; extendedTextMessage?: { text?: string } } }[] };
    for (const msg of evt.messages || []) {
      if (msg.key?.fromMe || !msg.message) continue;
      const jid = msg.key?.remoteJid || "";
      if (!jid.endsWith("@s.whatsapp.net")) continue; // ignora grupos/estados
      const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
      if (!text) continue;
      // Kill-switch por barbería: a diferencia del webhook de Meta, este socket
      // vive en memoria y no se corta solo al pausar el tenant (setTenantStatus
      // llama a logoutTenant, pero un mensaje puede llegar en la ventana antes
      // de que el logout surta efecto) -> comprobar SIEMPRE antes de procesar.
      const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
      if (tenant?.status === "paused" || tenant?.status === "churned") continue;
      const phone = "+" + jid.split("@")[0];
      await handleIncomingMessage(tenantId, phone, text).catch((e) => console.error("baileys incoming", e));
    }
  });

  return getStatus(tenantId);
}

export async function sendViaBaileys(tenantId: string, phone: string, body: string): Promise<void> {
  const c = conns.get(tenantId);
  if (!c || c.status !== "connected") {
    // Con sesión PERSISTIDA en disco, "no conectado" es un fallo real (p. ej.
    // tras un redeploy nadie reconectó): propagar para que el llamador NO
    // registre el envío como hecho. Sin sesión persistida, es "no configurado".
    const { existsSync } = await import("node:fs");
    if (existsSync(`.wa-sessions/${tenantId}`)) {
      throw new Error("Baileys: hay sesión guardada pero el socket no está conectado — reconéctalo desde WhatsApp del panel");
    }
    return;
  }
  const jid = phone.replace(/[^\d]/g, "") + "@s.whatsapp.net";
  // Un fallo real de envío (socket caído a mitad, error del propio WhatsApp)
  // debe PROPAGARSE — antes se tragaba con console.error, igual que el bug ya
  // corregido en sendViaMeta, y por la misma razón (el llamador no podía saber
  // que el mensaje nunca salió).
  await (c.sock as { sendMessage: (jid: string, content: unknown) => Promise<unknown> }).sendMessage(jid, { text: body });
}

export async function logoutTenant(tenantId: string): Promise<void> {
  const c = conns.get(tenantId);
  conns.delete(tenantId);
  await setConnected(tenantId, false);
  try {
    await (c?.sock as { logout?: () => Promise<void> } | undefined)?.logout?.();
  } catch {}
}

/** Reconecta las sesiones Baileys persistidas que no estén en memoria (tras un
 * reinicio del contenedor). Llamado desde el cron; jamás lanza. */
export async function reconnectPersistedSessions(tenantIds: string[]): Promise<void> {
  const { existsSync } = await import("node:fs");
  for (const id of tenantIds) {
    try {
      const c = conns.get(id);
      if (c && c.status === "connected") continue;
      if (!existsSync(`.wa-sessions/${id}`)) continue;
      await connectTenant(id);
    } catch (e) {
      console.error(`baileys: fallo reconectando tenant ${id}`, e);
    }
  }
}
