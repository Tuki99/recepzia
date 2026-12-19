// Demo por sector: los mensajes que llegan al número de la demo (el «hub», ver
// lib/demo-hub.ts) se reparten entre los negocios ficticios de cada sector.
//
//   · «… [dental]» (botones de la web)   → directo a Dana, sin preguntar.
//   · sin etiqueta y sin sector elegido  → menú de sectores; al elegir, se le
//                                          pasa a la recepcionista el primer
//                                          mensaje («¿tenéis hueco mañana?»).
//   · «cambiar de sector»                → menú otra vez.
//   · etiqueta desconocida «[spa]»       → menú (no se adivina).
//
// El hub guarda en SU conversación con ese teléfono el sector elegido
// (context.demoSector) y registra cada mensaje entrante con el id de Meta: es
// el único punto de idempotencia (un reintento de Meta no se procesa dos veces).
// Lo demás (agenda, IA, reglas, reservas) es el motor de siempre, en el negocio
// ficticio del sector.
import "server-only";
import { prisma } from "../db";
import { tenantDb } from "../tenant-db";
import { recordIncoming, sendWa, getOrCreateConversation } from "../wa/send";
import { normalizePhone } from "../phone";
import { PRIVACY_URL } from "../receptionist";
import { handleIncomingMessage } from "./engine";
import { handleIncomingMedia } from "./media";
import type { IncomingMedia } from "../wa/parseIncoming";
import { demoTenantFor } from "../demo-hub";
import {
  parseDemoTag, isSwitchRequest, sectorFromReply, isDemoSector, clientTextFromDemoMessage,
  demoMenuText, demoMenuRetryText, demoAiNotice, demoIntroText, type DemoSector,
} from "../demo";

export const DEMO_PICK_STATE = "DEMO_PICK";

interface HubCtx { demoSector?: string; demoPending?: string }

function parseCtx(s: string): HubCtx {
  try { return JSON.parse(s) as HubCtx; } catch { return {}; }
}

export interface DemoRouteResult {
  replies: string[];
  /** Sector al que se ha pasado el mensaje (null si se ha contestado desde el hub). */
  sector: DemoSector | null;
}

export async function routeDemoMessage(
  hubId: string,
  rawPhone: string,
  text: string,
  opts: { waMessageId?: string } = {}
): Promise<DemoRouteResult> {
  const phone = normalizePhone(rawPhone);
  const conv = await recordIncoming(hubId, phone, text, null, opts.waMessageId);
  if (!conv) return { replies: [], sector: null }; // reintento de Meta: ya procesado
  return routeFromHubConversation(hubId, phone, conv, text);
}

/** Foto, vídeo o nota de voz al número de la demo. */
export async function routeDemoMedia(
  hubId: string,
  rawPhone: string,
  media: IncomingMedia,
  opts: { waMessageId?: string } = {}
): Promise<DemoRouteResult> {
  const phone = normalizePhone(rawPhone);
  const hubConv = await getOrCreateConversation(hubId, phone);
  const ctx = parseCtx(hubConv.context);
  if (isDemoSector(ctx.demoSector) && hubConv.state !== DEMO_PICK_STATE) {
    const t = await demoTenantFor(ctx.demoSector);
    if (t) {
      // El negocio del sector registra el mensaje con su id de Meta (idempotente).
      await markNoticeGiven(t.id, phone);
      const res = await handleIncomingMedia(t.id, phone, media, opts);
      return { replies: res.replies, sector: ctx.demoSector };
    }
  }
  const conv = await recordIncoming(hubId, phone, "📎 Mensaje multimedia", null, opts.waMessageId);
  if (!conv) return { replies: [], sector: null };
  return routeFromHubConversation(hubId, phone, conv, "");
}

async function routeFromHubConversation(
  hubId: string,
  phone: string,
  conv: { id: string; state: string; context: string; botPaused: boolean; aiNoticeAt: Date | null },
  text: string
): Promise<DemoRouteResult> {
  const db = tenantDb(hubId);
  const replies: string[] = [];
  if (conv.botPaused) return { replies, sector: null }; // Alberto atiende a mano desde el panel del hub
  const ctx = parseCtx(conv.context);

  let noticeChecked = !!conv.aiNoticeAt || process.env.BOT_AI_NOTICE === "off";
  const ensureNotice = async () => {
    if (noticeChecked) return;
    noticeChecked = true;
    const claimed = await db.waConversation.updateMany({ where: { id: conv.id, aiNoticeAt: null }, data: { aiNoticeAt: new Date() } });
    if (claimed.count === 1) await send(demoAiNotice(PRIVACY_URL));
  };
  const send = async (msg: string) => {
    try {
      await sendWa(hubId, phone, msg);
    } catch (e) {
      console.error(`demo: fallo enviando WhatsApp (hub ${hubId})`, e);
    }
    replies.push(msg);
  };
  const sayHub = async (msg: string) => { await ensureNotice(); await send(msg); };
  const setHub = (state: string, c: HubCtx) =>
    db.waConversation.updateMany({ where: { id: conv.id }, data: { state, context: JSON.stringify(c) } });

  const forward = async (sector: DemoSector, forwardText: string, announce: boolean): Promise<DemoRouteResult> => {
    const t = await demoTenantFor(sector);
    if (!t) {
      console.error(`demo: falta el negocio ficticio de «${sector}» (scripts/demo-sectores.ts --aplicar)`);
      await setHub(DEMO_PICK_STATE, {});
      await sayHub(demoMenuText({ head: "Uy, la demo de ese sector no está disponible ahora mismo 😕" }));
      return { replies, sector: null };
    }
    await setHub("IDLE", { demoSector: sector });
    if (announce) await sayHub(demoIntroText(sector, t.name));
    else await ensureNotice();
    await markNoticeGiven(t.id, phone);
    const res = await handleIncomingMessage(t.id, phone, forwardText || "Hola");
    return { replies: [...replies, ...res.replies], sector };
  };

  const tag = parseDemoTag(text);
  if (tag.kind === "known") return forward(tag.sector, clientTextFromDemoMessage(text), tag.sector !== ctx.demoSector || conv.state === DEMO_PICK_STATE);

  if (isSwitchRequest(text)) {
    await setHub(DEMO_PICK_STATE, {});
    await sayHub(demoMenuText({ again: true }));
    return { replies, sector: null };
  }

  if (tag.kind === "unknown") {
    await setHub(DEMO_PICK_STATE, { demoPending: clientTextFromDemoMessage(text) });
    await sayHub(demoMenuText({ unknownTag: true }));
    return { replies, sector: null };
  }

  if (conv.state === DEMO_PICK_STATE) {
    const chosen = text ? sectorFromReply(text) : null;
    if (chosen) return forward(chosen, ctx.demoPending || "Hola", true);
    await sayHub(demoMenuRetryText());
    return { replies, sector: null };
  }

  if (isDemoSector(ctx.demoSector)) return forward(ctx.demoSector, text, false);

  // Primer mensaje sin sector («Hola, ¿tenéis hueco mañana por la tarde?»):
  // se guarda para pasárselo a la recepcionista en cuanto elija sector.
  await setHub(DEMO_PICK_STATE, text ? { demoPending: text.slice(0, 500) } : {});
  await sayHub(demoMenuText());
  return { replies, sector: null };
}

/**
 * El aviso de IA ya lo ha dado el número de la demo (demoAiNotice): no se
 * repite el de cada negocio ficticio, que además diría que los datos los trata
 * un negocio que no existe.
 */
async function markNoticeGiven(sectorTenantId: string, phone: string) {
  const c = await getOrCreateConversation(sectorTenantId, phone);
  if (!c.aiNoticeAt) {
    await prisma.waConversation.updateMany({ where: { id: c.id, aiNoticeAt: null }, data: { aiNoticeAt: new Date() } });
  }
}
