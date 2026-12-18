// Webhook del bot de Telegram: /status, vinculación de negocios y ayuda.
// Seguridad: Telegram manda X-Telegram-Bot-Api-Secret-Token; sin match, 401.
import { NextResponse } from "next/server";
import { statfsSync } from "node:fs";
import { prisma } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { sendTelegram } from "@/lib/telegram";
import { rateLimit } from "@/lib/ratelimit";
import { fmtTime } from "@/lib/constants";
import { ymdInTz, dayBoundsTz } from "@/lib/dates";

export const dynamic = "force-dynamic";

async function estadoSistema(): Promise<string> {
  const lineas: string[] = ["📋 Estado de Recepzia"];
  try {
    await prisma.$queryRaw`SELECT 1`;
    lineas.push("✅ Panel y base de datos: OK");
  } catch {
    lineas.push("🔴 Base de datos: sin respuesta");
  }
  const backup = await prisma.auditLog.findFirst({ where: { action: "backup.done" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }).catch(() => null);
  const age = backup ? Math.round((Date.now() - backup.createdAt.getTime()) / 3600_000) : null;
  lineas.push(age !== null && age <= 26 ? `✅ Último backup: hace ${age}h` : `⚠️ Último backup: ${age === null ? "sin registro" : `hace ${age}h`}`);
  try {
    const s = statfsSync("/");
    const pct = Math.round((1 - s.bavail / s.blocks) * 100);
    lineas.push(pct < 90 ? `✅ Disco: ${pct}%` : `⚠️ Disco: ${pct}%`);
  } catch { /* sin statfs no pasa nada */ }
  const cron = await prisma.auditLog.findFirst({ where: { action: "cron.run" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }).catch(() => null);
  const cronMin = cron ? Math.round((Date.now() - cron.createdAt.getTime()) / 60_000) : null;
  lineas.push(cronMin !== null && cronMin <= 10 ? `✅ Cron: hace ${cronMin} min` : `⚠️ Cron: ${cronMin === null ? "sin registro" : `hace ${cronMin} min`}`);
  return lineas.join("\n");
}

async function estadoNegocio(tenantId: string, nombre: string, tz = "Europe/Madrid"): Promise<string> {
  const { end: fin } = dayBoundsTz(ymdInTz(new Date(), tz), tz);
  const hoy = dayBoundsTz(ymdInTz(new Date(), tz), tz).start;
  const [citas, pendientes] = await Promise.all([
    prisma.booking.findMany({
      where: { tenantId, startAt: { gte: new Date(), lt: fin }, status: { in: ["pending", "confirmed"] } },
      include: { client: true, service: true },
      orderBy: { startAt: "asc" }, take: 6,
    }),
    prisma.booking.count({ where: { tenantId, startAt: { gte: hoy }, status: "pending" } }),
  ]);
  const lineas = [`📋 ${nombre} — lo que queda hoy`];
  if (!citas.length) lineas.push("Sin más citas hoy. Tu asistente sigue pendiente del WhatsApp.");
  for (const b of citas) lineas.push(`· ${fmtTime(b.startAt)} ${b.client.name} — ${b.service.name}`);
  if (pendientes) lineas.push(`⏳ ${pendientes} por confirmar`);
  return lineas.join("\n");
}

export async function POST(req: Request) {
  const rl = rateLimit("tg-webhook", 120, 60_000);
  if (!rl.ok) return new NextResponse("rate limited", { status: 429 });
  const secret = await getSetting("telegram.webhookSecret");
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return new NextResponse("forbidden", { status: 401 });
  }

  const update = (await req.json().catch(() => null)) as { message?: { text?: string; chat?: { id?: number } } } | null;
  const text = (update?.message?.text || "").trim();
  const chatId = String(update?.message?.chat?.id || "");
  if (!chatId || !text) return NextResponse.json({ ok: true });

  const adminChat = await getSetting("telegram.chatId");
  const startCode = text.match(/^\/start\s+([A-Z0-9]{6,12})$/i)?.[1];

  if (startCode) {
    // ¿Es el código del ADMIN del sistema?
    const adminCode = await getSetting("telegram.adminLinkCode");
    if (adminCode && startCode.toUpperCase() === adminCode.toUpperCase()) {
      const { setSetting } = await import("@/lib/settings");
      await setSetting("telegram.chatId", chatId, "telegram-webhook");
      await setSetting("telegram.adminLinkCode", "", "telegram-webhook");
      await sendTelegram(chatId, "✅ Chat de administración vinculado. Recibirás las alertas de sistema aquí. Prueba /status.");
      return NextResponse.json({ ok: true });
    }
    // Vinculación de un negocio: /start CODIGO (desde el enlace t.me del panel)
    const tenant = await prisma.tenant.findFirst({ where: { telegramLinkCode: startCode.toUpperCase() } });
    if (tenant) {
      await prisma.tenant.update({ where: { id: tenant.id }, data: { telegramChatId: chatId, telegramLinkCode: "" } });
      await sendTelegram(chatId, `✅ Telegram vinculado a ${tenant.name}. Te avisaré de citas nuevas y cancelaciones, y con /status te digo cómo va el día.`);
    } else {
      await sendTelegram(chatId, "Ese código no es válido o ya se usó. Genera otro desde Ajustes → Telegram en tu panel.");
    }
    return NextResponse.json({ ok: true });
  }

  const tenant = await prisma.tenant.findFirst({ where: { telegramChatId: chatId } });

  if (/^\/(status|estado)/i.test(text)) {
    if (adminChat && chatId === adminChat) await sendTelegram(chatId, await estadoSistema());
    else if (tenant) await sendTelegram(chatId, await estadoNegocio(tenant.id, tenant.name, tenant.timezone));
    else await sendTelegram(chatId, "Este chat no está vinculado. Hazlo desde tu panel: Ajustes → Telegram.");
    return NextResponse.json({ ok: true });
  }

  if (/^\/start/.test(text)) {
    await sendTelegram(chatId, adminChat && chatId === adminChat
      ? "👋 Bot de Recepzia listo. /status — estado del sistema. Los avisos llegan solos."
      : tenant
        ? `👋 Este chat está vinculado a ${tenant.name}. /status — cómo va el día.`
        : "👋 Soy el bot de Recepzia. Vincúlame desde tu panel (Ajustes → Telegram) y te aviso de lo importante.");
  }
  return NextResponse.json({ ok: true });
}
