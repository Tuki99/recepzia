import "server-only";
import type { Tenant } from "@prisma/client";
import { runHealthChecks } from "./health";
import { prisma } from "./db";
import { tenantDb, type TenantDb } from "./tenant-db";
import { sendWa } from "./wa/send";
import { sendWaSmart } from "./wa/smart";
import { logAudit } from "./audit";
import { expireStaleOffers } from "./waitlist";
import { accrueVisit } from "./loyalty";
import { runDailyDigest } from "./digest";
import { runWeeklyReport } from "./weekly";
import { runReviewRequests } from "./reviews";
import { runTrialChecks } from "./trial";
import { parseReminderHours } from "./tenant";
import { fmtTime, fmtDateShort, WEEKDAYS } from "./constants";
import { verticalOf } from "./vertical";

const OCCUPYING = ["pending", "confirmed"] as const;

async function runReminderField(db: TenantDb, tenant: Tenant, field: "reminded24" | "reminded2", hours: number, now: Date): Promise<number> {
  // Ventana SIEMPRE relativa a "ahora": "cualquier cita ocupante, todavía sin
  // recordar, que empieza dentro de las próximas H horas y aún no ha
  // empezado". Sin ancla a la ejecución anterior: una fila que sigue con el
  // flag en false vuelve a aparecer en TODOS los ticks siguientes mientras
  // siga "debida" — así una ejecución que falla a mitad de lote se autocura
  // sola 5 min después, sin necesitar recordar cuándo corrió el cron por
  // última vez ni arriesgar que una caída larga "desborde" la ventana.
  const dueBy = new Date(now.getTime() + hours * 3600000);
  const where =
    field === "reminded24"
      ? { status: { in: [...OCCUPYING] }, startAt: { gt: now, lte: dueBy }, reminded24: false, client: { waOptOutAt: null } }
      : { status: { in: [...OCCUPYING] }, startAt: { gt: now, lte: dueBy }, reminded2: false, client: { waOptOutAt: null } };
  // client.waOptOutAt: quien escribió BAJA no recibe recordatorios.

  const bookings = await db.booking.findMany({ where, include: { client: true, barber: true, service: true } });

  let sent = 0;
  for (const b of bookings) {
    // CAS: reclama el envío ANTES de mandarlo, para que dos ejecuciones
    // solapadas del cron (proceso lento bajo carga del servidor compartido)
    // nunca manden el mismo recordatorio dos veces.
    const claimWhere = field === "reminded24" ? { id: b.id, reminded24: false } : { id: b.id, reminded2: false };
    const claimData = field === "reminded24" ? { reminded24: true } : { reminded2: true };
    const claimed = await db.booking.updateMany({ where: claimWhere, data: claimData });
    if (claimed.count !== 1) continue;

    try {
      const when = `${WEEKDAYS[b.startAt.getDay()].toLowerCase()} ${fmtDateShort(b.startAt)} a las ${fmtTime(b.startAt)}`;
      // El de 24h pide respuesta (confirmar o liberar el hueco → alimenta la
      // recuperación); el de 2h se queda puramente informativo.
      const msg =
        field === "reminded24"
          ? `Te recordamos tu cita: *${b.service.name}* con *${b.barber.name.split(" ")[0]}* el ${when}.\n\nResponde *SÍ* para confirmar tu asistencia, o *CANCELAR* si no puedes venir (así ese hueco no se pierde) 🙏`
          : `Te recordamos tu cita: *${b.service.name}* con *${b.barber.name.split(" ")[0]}* el ${when}. ¡Te esperamos! ${verticalOf(tenant).emoji}`;
      // Fuera de la ventana de 24 h solo llega la plantilla aprobada («reminder»).
      await sendWaSmart(
        tenant.id,
        b.client.phone,
        msg,
        { key: "reminder", params: [b.client.name.split(" ")[0] || "cliente", b.service.name, b.barber.name.split(" ")[0], when, tenant.name] },
        { kind: "system", clientId: b.clientId, meta: { bookingId: b.id, reminderField: field } }
      );
      sent++;
    } catch (e) {
      // El CAS ya reclamó la fila, pero el envío en sí falló (blip transitorio
      // de BD/red). Revertir el flag para que el SIGUIENTE tick (5 min
      // después) la vuelva a encontrar como "debida" — sin esto, la cita
      // quedaría marcada como recordada sin haberlo estado NUNCA, de forma
      // permanente (la ventana no tiene otra vía para volver a alcanzarla).
      // Aislado por ítem: un fallo aquí no debe abortar el resto del lote.
      console.error(`cron: fallo enviando recordatorio ${field} para booking ${b.id} (tenant ${tenant.id})`, e);
      const revertData = field === "reminded24" ? { reminded24: false } : { reminded2: false };
      await db.booking.updateMany({ where: { id: b.id }, data: revertData }).catch(() => {});
    }
  }
  return sent;
}

export interface ReminderStats { sent: number }

/** reminderHours es posicional: índice 0 -> columna reminded24, índice 1 ->
 * reminded2 (el schema solo tiene esas dos columnas fijas). Un array con más
 * de 2 valores ignora el resto; el ORDEN del array no representa "más o
 * menos horas", solo qué campo se marca. */
export async function runReminders(db: TenantDb, tenant: Tenant, now: Date): Promise<ReminderStats> {
  const hours = parseReminderHours(tenant.reminderHours);
  let sent = 0;
  if (hours[0] !== undefined) sent += await runReminderField(db, tenant, "reminded24", hours[0], now);
  if (hours[1] !== undefined) sent += await runReminderField(db, tenant, "reminded2", hours[1], now);
  return { sent };
}

/** Margen tras la HORA DE FIN de la cita antes de darla por completada: deja
 * al barbero tiempo de marcar un "no vino" él mismo. */
export const AUTO_COMPLETE_GRACE_MIN = 180;
/** Antigüedad máxima (por hora de fin) de una cita que el cron cierra solo. */
export const AUTO_COMPLETE_MAX_AGE_DAYS = 7;

/** Cierra solas las citas CONFIRMADAS cuya hora de fin pasó hace más de
 * AUTO_COMPLETE_GRACE_MIN: pasan a "completed" y acumulan visita/fidelidad,
 * igual que si el barbero pulsara "Completada". Sin esto, las citas pasadas se
 * quedaban "confirmadas" para siempre y los contadores del panel no cuadraban.
 * Las "pending" pasadas NO se tocan: no sabemos si el cliente vino.
 * El barbero puede corregir después a "no vino" (setBookingStatus revierte). */
export async function closePastBookings(db: TenantDb, tenant: Tenant, now: Date): Promise<number> {
  // Solo citas RECIENTES: las confirmadas antiguas son histórico que nadie
  // cerró. Darlas por completadas de golpe sumaba cientos de visitas a la
  // fidelidad (y el bot podía anunciar premios que no tocaban).
  const candidates = await db.booking.findMany({
    where: {
      status: "confirmed",
      endAt: {
        lt: new Date(now.getTime() - AUTO_COMPLETE_GRACE_MIN * 60000),
        gte: new Date(now.getTime() - AUTO_COMPLETE_MAX_AGE_DAYS * 86400000),
      },
    },
    select: { id: true, clientId: true, priceCents: true },
    take: 500,
  });
  let closed = 0;
  for (const b of candidates) {
    // CAS: solo si sigue "confirmed" (el barbero pudo marcarla mientras tanto).
    const claimed = await db.booking.updateMany({ where: { id: b.id, status: "confirmed" }, data: { status: "completed" } });
    if (claimed.count !== 1) continue;
    await accrueVisit(db, b.clientId, b.priceCents);
    closed++;
  }
  if (closed) {
    await logAudit({ tenantId: tenant.id, actor: "cron", action: "booking.autocompleted", entity: "booking", summary: `${closed} cita(s) pasada(s) marcadas como completadas` });
  }
  return closed;
}

export interface CronRunSummary {
  tenantsProcessed: number;
  remindersSent: number;
  offersExpired: number;
  offersReoffered: number;
  bookingsClosed: number;
}

/** Orquestador de todo el cron: recorre los tenants ACTIVOS (respeta el
 * kill-switch de Fase A — paused/churned quedan fuera), y para cada uno
 * caduca ofertas de lista de espera + envía recordatorios. Registra un
 * AuditLog('cron.run') global (tenantId null) que /admin/system usa como
 * señal de salud (última ejecución hace N min) — es solo un latido, no un
 * ancla funcional: cada tenant se procesa de forma aislada (un fallo en uno
 * no afecta a los demás) y se loguea con console.error para que no quede
 * invisible en producción. */
export async function runCronOnce(now: Date = new Date()): Promise<CronRunSummary> {
  const tenants = await prisma.tenant.findMany({ where: { status: { in: ["active", "trial"] } } });

  let remindersSent = 0;
  let offersExpired = 0;
  let offersReoffered = 0;
  let bookingsClosed = 0;

  for (const tenant of tenants) {
    const db = tenantDb(tenant.id);
    const waitlistStats = await expireStaleOffers(tenant.id).catch((e) => {
      console.error(`cron: fallo en expireStaleOffers para tenant ${tenant.id}`, e);
      return { expired: 0, reoffered: 0 };
    });
    // Resumen diario al dueño (si toca la hora y no se envió hoy)
    await runDailyDigest(db, tenant, now).catch((e) => {
      console.error(`cron: fallo en runDailyDigest para tenant ${tenant.id}`, e);
    });
    // Informe semanal (lunes por la mañana)
    await runWeeklyReport(db, tenant, now).catch((e) => {
      console.error(`cron: fallo en runWeeklyReport para tenant ${tenant.id}`, e);
    });
    offersExpired += waitlistStats.expired;
    offersReoffered += waitlistStats.reoffered;

    const reminderStats = await runReminders(db, tenant, now).catch((e) => {
      console.error(`cron: fallo en runReminders para tenant ${tenant.id}`, e);
      return { sent: 0 };
    });
    remindersSent += reminderStats.sent;

    bookingsClosed += await closePastBookings(db, tenant, now).catch((e) => {
      console.error(`cron: fallo en closePastBookings para tenant ${tenant.id}`, e);
      return 0;
    });

    await runReviewRequests(db, tenant, now).catch((e) => {
      console.error(`cron: fallo en runReviewRequests para tenant ${tenant.id}`, e);
    });
  }

  // Pruebas vencidas: aviso al admin, una vez por barbería.
  await runTrialChecks(now).catch((e) => console.error("cron: fallo en runTrialChecks", e));

  await logAudit({
    tenantId: null, actor: "cron", action: "cron.run",
    summary: `${tenants.length} tenant(s) · ${remindersSent} recordatorio(s) · ${offersExpired} oferta(s) caducada(s)`,
    meta: { tenantsProcessed: tenants.length, remindersSent, offersExpired, offersReoffered, bookingsClosed },
    createdAt: now,
  });

  // Vigilante de salud (backup fresco, disco): aislado para que un fallo
  // suyo jamás tumbe recordatorios ni ofertas.
  await runHealthChecks().catch((e) => console.error("health checks:", e));

  // Poda de auditoría técnica (1 vez al día, tras el latido de las 04:0x):
  // los cron.run son ~105k filas/año y engordarían consultas y backups sin fin.
  if (now.getUTCHours() === 4 && now.getUTCMinutes() < 5) {
    const d30 = new Date(now.getTime() - 30 * 86400_000);
    const d365 = new Date(now.getTime() - 365 * 86400_000);
    await prisma.auditLog.deleteMany({ where: { action: "cron.run", createdAt: { lt: d30 } } }).catch(() => {});
    await prisma.auditLog.deleteMany({ where: { action: { in: ["backup.done", "login.failed"] }, createdAt: { lt: d365 } } }).catch(() => {});
  }

  return { tenantsProcessed: tenants.length, remindersSent, offersExpired, offersReoffered, bookingsClosed };
}
