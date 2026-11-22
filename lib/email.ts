// Ruby — envío de correo por SMTP propio (mail.solunet.es).
// Sin "server-only": solo depende de nodemailer (sin imports internos), así es
// reutilizable también desde scripts. Config por variables de entorno SMTP_*.
import nodemailer, { type Transporter } from "nodemailer";
import { getSetting } from "./settings";

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  fromName?: string;
  /** Valor del header List-Unsubscribe, p. ej. "<mailto:info@solunet.es?subject=BAJA>". */
  listUnsubscribe?: string;
}

export interface SendMailResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

interface SmtpConfig { host: string; port: number; user: string; pass: string; from: string }

/** Config SMTP efectiva: primero el panel (/admin/settings), después el entorno. */
async function smtpConfig(): Promise<SmtpConfig> {
  const [host, portS, user, pass, from] = await Promise.all([
    getSetting("smtp.host"), getSetting("smtp.port"), getSetting("smtp.user"), getSetting("smtp.pass"), getSetting("smtp.from"),
  ]);
  if (!host || !user || !pass) {
    throw new Error("SMTP no configurado: rellena Correo del sistema en /admin/settings (o SMTP_HOST/USER/PASS)");
  }
  const p = parseInt(portS || "465", 10);
  return { host, port: Number.isFinite(p) ? p : 465, user, pass, from: from || user };
}

let cached: Transporter | null = null;
let cachedFp = "";

async function transporter(): Promise<{ t: Transporter; cfg: SmtpConfig }> {
  const cfg = await smtpConfig();
  const fp = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.pass}`;
  if (cached && fp === cachedFp) return { t: cached, cfg };
  cachedFp = fp;
  const { host, port, user, pass } = cfg;
  cached = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 = SSL implícito; 587 = STARTTLS
    requireTLS: port !== 465, // fuerza STARTTLS en 587 (nunca enviar en claro)
    connectionTimeout: 12000, // 12s para abrir el socket → la UI no se cuelga
    greetingTimeout: 12000, // 12s para el saludo del servidor
    socketTimeout: 20000, // 20s de inactividad
    auth: { user, pass },
  });
  return { t: cached, cfg };
}

/** Convierte un cuerpo HTML a texto plano razonable (fallback multipart). */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(?:br|BR)\s*\/?>/g, "\n")
    .replace(/<\/(?:p|div|h[1-6]|li)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/** Envía un correo. No lanza: devuelve { ok, error }. */
export async function sendMail(input: SendMailInput): Promise<SendMailResult> {
  try {
    const { t, cfg } = await transporter();
    const from = cfg.from;
    const fromHeader = input.fromName
      ? `"${input.fromName.replace(/["\r\n]/g, "")}" <${from}>`
      : from;
    const headers: Record<string, string> = {};
    if (input.listUnsubscribe) headers["List-Unsubscribe"] = input.listUnsubscribe;
    const info = await t.sendMail({
      from: fromHeader,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text || htmlToText(input.html),
      replyTo: input.replyTo || from, // por defecto, responder a la propia cuenta
      headers,
      date: new Date(),
    });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const code = (e as { code?: string })?.code;
    // Log para diagnosticar entregabilidad / timeouts / auth desde los logs del contenedor.
    console.error(
      `[email] fallo SMTP to=${input.to} code=${code || "?"}: ${msg}`,
    );
    return { ok: false, error: msg };
  }
}

/** Verifica conexión/credenciales SMTP sin enviar (health-check). */
export async function verifySmtp(): Promise<SendMailResult> {
  try {
    const { t } = await transporter();
    await t.verify();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
