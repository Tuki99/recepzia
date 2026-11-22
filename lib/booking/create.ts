import "server-only";
import { Prisma } from "@prisma/client";
import type { TenantDb } from "../tenant-db";
import { withSerializableRetry, isWriteConflict } from "../db-retry";

// Estados que OCUPAN la agenda (deben coincidir con el WHERE del constraint
// booking_no_overlap en prisma/constraints.sql y con slots.ts).
const OCCUPYING = ["pending", "confirmed", "completed"] as const;

type BookingReader = Pick<TenantDb, "booking">;

/** ¿El barbero está libre en [start, start+durationMin)? Usa el cliente que se le
 * pase — DENTRO de una transacción hay que pasarle el `tx` (no reconstruir un
 * tenantDb nuevo, que escaparía del snapshot de la transacción). */
export async function isSlotFree(db: BookingReader, barberId: string, start: Date, durationMin: number): Promise<boolean> {
  const end = new Date(start.getTime() + durationMin * 60000);
  const overlap = await db.booking.findFirst({
    where: { barberId, status: { in: [...OCCUPYING] }, startAt: { lt: end }, endAt: { gt: start } },
  });
  return !overlap;
}

/** ¿El error es un conflicto de hueco? 23P01 = salta el constraint EXCLUDE
 * booking_no_overlap (defensa definitiva en Postgres). P2002 no puede
 * originarse hoy en Booking (no tiene ningún @unique más allá del id
 * autogenerado) — se deja como red de seguridad barata si algún día se añade
 * uno. P2034 = conflicto de serialización tras agotar los reintentos de
 * withSerializableRetry (caso raro; mejor "elige otra hora" que un 500). */
function isSlotConflict(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002" || e.code === "P2034") return true;
    const meta = e.meta as { code?: string } | undefined;
    if (meta?.code === "23P01") return true;
  }
  if (isWriteConflict(e)) return true;
  const msg = String((e as { message?: string })?.message ?? e);
  return /23P01|exclusion constraint|booking_no_overlap/i.test(msg);
}

export interface CreateBookingInput {
  tenantId: string;
  clientId: string;
  barberId: string;
  serviceId: string;
  startAt: Date;
  durationMin: number;
  priceCents: number;
  source: string;
  status?: string; // def. "confirmed"
  notes?: string;
  fromWaitlist?: boolean;
  confirmedAt?: Date | null;
}

export type SafeBooking = Prisma.BookingGetPayload<{ include: { client: true; barber: true; service: true } }>;
export type CreateResult =
  | { ok: true; booking: SafeBooking }
  | { ok: false; reason: "slot-taken" | "invalid-relation" };
export type RescheduleResult =
  | { ok: true }
  | { ok: false; reason: "slot-taken" | "invalid-relation" };

async function relationsBelongToTenant(
  db: TenantDb,
  input: Pick<CreateBookingInput, "clientId" | "barberId" | "serviceId">
): Promise<boolean> {
  const [client, barber, service] = await Promise.all([
    db.client.findFirst({ where: { id: input.clientId }, select: { id: true } }),
    db.barber.findFirst({ where: { id: input.barberId }, select: { id: true } }),
    db.service.findFirst({ where: { id: input.serviceId }, select: { id: true } }),
  ]);
  return !!client && !!barber && !!service;
}

/**
 * Crea una reserva de forma ATÓMICA y segura frente a doble reserva:
 *  - recheck de solape + create dentro de la MISMA transacción Serializable
 *    (con el `tx`, que conserva la inyección de tenantId de tenantDb) — bajo
 *    Serializable, dos transacciones concurrentes que leen/escriben conjuntos
 *    de filas solapados abortan una de las dos (P2034), que se reintenta hasta
 *    3 veces (withSerializableRetry) antes de rendirse;
 *  - el constraint Postgres booking_no_overlap es la defensa DEFINITIVA ante
 *    carreras concurrentes: si salta (23P01) se traduce a {ok:false,slot-taken}.
 * NO hace sendWa/logAudit/revalidatePath: eso va FUERA, tras el commit.
 */
export async function createBookingSafe(db: TenantDb, input: CreateBookingInput): Promise<CreateResult> {
  // Las FK simples garantizan existencia, pero no que las cuatro filas sean
  // del mismo tenant. Esta frontera central protege panel, bot y waitlist.
  if (!(await relationsBelongToTenant(db, input))) {
    return { ok: false, reason: "invalid-relation" };
  }
  const endAt = new Date(input.startAt.getTime() + input.durationMin * 60000);
  try {
    return await withSerializableRetry(db, async (tx) => {
      if (!(await isSlotFree(tx as unknown as BookingReader, input.barberId, input.startAt, input.durationMin))) {
        return { ok: false, reason: "slot-taken" } as const;
      }
      const booking = await tx.booking.create({
        data: {
          tenantId: input.tenantId,
          clientId: input.clientId,
          barberId: input.barberId,
          serviceId: input.serviceId,
          startAt: input.startAt,
          endAt,
          status: input.status ?? "confirmed",
          priceCents: input.priceCents,
          source: input.source,
          notes: input.notes ?? "",
          fromWaitlist: input.fromWaitlist ?? false,
          confirmedAt: input.confirmedAt === undefined ? new Date() : input.confirmedAt,
        },
        include: { client: true, barber: true, service: true },
      });
      return { ok: true, booking } as const;
    });
  } catch (e) {
    if (isSlotConflict(e)) return { ok: false, reason: "slot-taken" };
    throw e;
  }
}

/**
 * Reprograma (mueve) una cita existente de forma atómica: recheck de solape
 * EXCLUYENDO la propia cita + updateMany en la misma transacción Serializable.
 * El `where` del updateMany exige que la cita SIGA en un estado reprogramable
 * (no confiar solo en que el caller ya filtró — si en el futuro se añade otra
 * vía de reprogramar sin ese filtro, esto evita reactivar silenciosamente una
 * cita cancelada/completada/no-show). tenantDb prohíbe `update` de registro
 * único, por eso updateMany.
 */
export async function rescheduleSafe(
  db: TenantDb,
  input: { bookingId: string; barberId: string; newStart: Date; durationMin: number }
): Promise<RescheduleResult> {
  const barber = await db.barber.findFirst({
    where: { id: input.barberId },
    select: { id: true },
  });
  if (!barber) return { ok: false, reason: "invalid-relation" };

  const endAt = new Date(input.newStart.getTime() + input.durationMin * 60000);
  try {
    return await withSerializableRetry(db, async (tx) => {
      const overlap = await tx.booking.findFirst({
        where: {
          barberId: input.barberId,
          id: { not: input.bookingId },
          status: { in: [...OCCUPYING] },
          startAt: { lt: endAt },
          endAt: { gt: input.newStart },
        },
      });
      if (overlap) return { ok: false, reason: "slot-taken" } as const;
      const res = await tx.booking.updateMany({
        where: { id: input.bookingId, status: { in: [...OCCUPYING] } },
        data: { startAt: input.newStart, endAt, barberId: input.barberId, status: "confirmed" },
      });
      if (res.count !== 1) return { ok: false, reason: "slot-taken" } as const; // ya no reprogramable (cancelada/completada entretanto)
      return { ok: true } as const;
    });
  } catch (e) {
    if (isSlotConflict(e)) return { ok: false, reason: "slot-taken" };
    throw e;
  }
}
