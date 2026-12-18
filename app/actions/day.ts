"use server";
// Acciones del día a día del barbero (v4): mover una cita de hora y avisar a
// los siguientes clientes de que va con retraso.
import { revalidatePath } from "next/cache";
import { getTenantContextStrict } from "@/lib/ctx";
import { tenantPerms } from "@/lib/rbac";
import { logAudit } from "@/lib/audit";
import { rescheduleSafe } from "@/lib/booking/create";
import { sendWaSmart } from "@/lib/wa/smart";
import { fmtTime, WEEKDAYS, type Role } from "@/lib/constants";
import { verticalOf } from "@/lib/vertical";
import { dayBoundsTz, ymdInTz } from "@/lib/dates";

type Ctx = Awaited<ReturnType<typeof getTenantContextStrict>>;

/** El barbero actúa sobre sus citas; sobre las de otros, solo si ve todas las agendas y puede crear citas. */
function canTouch(ctx: Ctx, bookingBarberId: string): boolean {
  if (ctx.session.role !== "barber") return true;
  const p = tenantPerms(ctx.tenant, ctx.session.role as Role);
  if (ctx.session.barberId && ctx.session.barberId === bookingBarberId) return true;
  return p.seesAllCalendars && p.canCreateBookings;
}

function whenLabel(d: Date, tz: string) {
  const day = new Date(ymdInTz(d, tz) + "T12:00:00Z");
  return `el ${WEEKDAYS[day.getUTCDay()].toLowerCase()} ${day.getUTCDate()} a las ${fmtTime(d)}`;
}

export async function rescheduleBooking(input: { bookingId: string; barberId: string; startIso: string; notify: boolean }) {
  const ctx = await getTenantContextStrict();
  const { db, tenant, tenantId, session } = ctx;
  const b = await db.booking.findFirst({ where: { id: input.bookingId }, include: { client: true, service: true, barber: true } });
  if (!b) return { ok: false as const, error: "La cita ya no existe" };
  if (!canTouch(ctx, b.barberId) || !canTouch(ctx, input.barberId)) return { ok: false as const, error: "No puedes mover esta cita" };
  if (b.status !== "pending" && b.status !== "confirmed") return { ok: false as const, error: "Solo se pueden mover citas pendientes o confirmadas" };
  const newStart = new Date(input.startIso);
  if (Number.isNaN(newStart.getTime()) || newStart.getTime() < Date.now() - 5 * 60_000) return { ok: false as const, error: "Elige una hora futura" };
  const offers = await db.barberService.findFirst({ where: { barberId: input.barberId, serviceId: b.serviceId }, select: { barberId: true } });
  if (!offers) return { ok: false as const, error: "Esa persona no hace este servicio" };

  const res = await rescheduleSafe(db, { bookingId: b.id, barberId: input.barberId, newStart, durationMin: b.service.durationMin });
  if (!res.ok) return { ok: false as const, error: "Ese hueco acaba de ocuparse. Elige otro." };
  // Nueva hora: los recordatorios vuelven a enviarse.
  await db.booking.updateMany({ where: { id: b.id }, data: { reminded24: false, reminded2: false } });

  const newBarber = input.barberId === b.barberId ? b.barber : await db.barber.findFirst({ where: { id: input.barberId } });
  const tz = tenant.timezone;
  const label = `${whenLabel(newStart, tz)}${newBarber ? ` con ${newBarber.name.split(" ")[0]}` : ""}`;
  await logAudit({ tenantId, actor: session.email, action: "booking.rescheduled", entity: "booking", entityId: b.id, summary: `${b.client.name}: movida → ${label}` });

  let notified: "sent" | "failed" | "skipped" = "skipped";
  if (input.notify) {
    const first = b.client.name.split(" ")[0];
    const msg = `Hola ${first} 👋 Hemos cambiado tu cita de *${b.service.name}*: ahora es ${label}. Si no te va bien, respóndenos por aquí y lo arreglamos. ${verticalOf(tenant).emoji}`;
    try {
      await sendWaSmart(tenantId, b.client.phone, msg, { key: "change", params: [first, b.service.name, label, tenant.name] }, { kind: "system", clientId: b.clientId, meta: { bookingId: b.id, rescheduled: true } });
      notified = "sent";
    } catch (e) {
      console.error(`reschedule: no se pudo avisar al cliente (booking ${b.id})`, e);
      notified = "failed";
    }
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/calendar");
  revalidatePath(`/dashboard/bookings/${b.id}`);
  return { ok: true as const, label, notified };
}

/** Clientes a los que afecta un retraso: citas abiertas del barbero que empiezan en las próximas 3 h. */
async function delayTargets(ctx: Ctx, barberId: string) {
  const { db, tenant } = ctx;
  const now = new Date();
  const { end } = dayBoundsTz(ymdInTz(now, tenant.timezone), tenant.timezone);
  const until = new Date(Math.min(end.getTime(), now.getTime() + 3 * 3600_000));
  return db.booking.findMany({
    where: { barberId, status: { in: ["pending", "confirmed"] }, startAt: { gt: now, lt: until } },
    include: { client: { select: { id: true, name: true, phone: true, blocked: true } } },
    orderBy: { startAt: "asc" },
    take: 6,
  });
}

export async function previewDelay(barberId: string) {
  const ctx = await getTenantContextStrict();
  if (!canTouch(ctx, barberId)) return { ok: false as const, error: "No puedes avisar por otra persona" };
  const rows = await delayTargets(ctx, barberId);
  return { ok: true as const, clients: rows.filter((r) => !r.client.blocked).map((r) => ({ name: r.client.name, time: fmtTime(r.startAt) })) };
}

export async function sendDelay(barberId: string, minutes: number) {
  const ctx = await getTenantContextStrict();
  const { tenantId, session, db, tenant } = ctx;
  if (!canTouch(ctx, barberId)) return { ok: false as const, error: "No puedes avisar por otra persona" };
  const mins = [5, 10, 15, 20, 30, 45].includes(minutes) ? minutes : 15;
  const barber = await db.barber.findFirst({ where: { id: barberId }, select: { name: true } });
  const rows = (await delayTargets(ctx, barberId)).filter((r) => !r.client.blocked);
  let sent = 0;
  let failed = 0;
  for (const r of rows) {
    const later = new Date(r.startAt.getTime() + mins * 60_000);
    const msg = `Hola ${r.client.name.split(" ")[0]} 👋 ${barber?.name.split(" ")[0] ?? `Tu ${verticalOf(tenant).staffSingular.toLowerCase()}`} va con unos ${mins} minutos de retraso. Tu cita de las ${fmtTime(r.startAt)} empezará hacia las ${fmtTime(later)}. ¡Perdona las molestias! ${verticalOf(tenant).emoji}`;
    try {
      await sendWaSmart(
        tenantId,
        r.client.phone,
        msg,
        { key: "delay", params: [r.client.name.split(" ")[0] || "cliente", barber?.name.split(" ")[0] ?? "Tu barbero", String(mins), fmtTime(r.startAt), fmtTime(later)] },
        { kind: "system", clientId: r.client.id, meta: { bookingId: r.id, delay: mins } }
      );
      sent++;
    } catch (e) {
      console.error(`delay: no se pudo avisar (booking ${r.id})`, e);
      failed++;
    }
  }
  await logAudit({ tenantId, actor: session.email, action: "day.delay_notified", entity: "barber", entityId: barberId, summary: `Aviso de ${mins} min de retraso a ${sent} cliente(s)${failed ? ` (${failed} sin entregar)` : ""}` });
  return { ok: true as const, sent, failed };
}
