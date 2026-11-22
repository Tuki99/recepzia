import "server-only";
import { Prisma } from "@prisma/client";
import type { TenantDb } from "./tenant-db";

/** ¿Es un conflicto de escritura/serialización recuperable con reintento? (P2034
 * de Prisma: write conflict / deadlock en transacción interactiva Serializable). */
function isWriteConflict(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") return true;
  return /P2034|write conflict|could not serialize access/i.test(String((e as { message?: string })?.message ?? e));
}

/**
 * Ejecuta `fn` dentro de una transacción interactiva Serializable, reintentando
 * un número acotado de veces si Postgres aborta por conflicto de serialización
 * (dos transacciones concurrentes leyeron/escribieron el mismo conjunto de filas
 * — p.ej. dos ofertas de lista de espera para el mismo hueco a la vez). Bajo
 * Serializable, el "recheck + create/update" sí detecta conflictos aunque las
 * transacciones toquen filas *distintas* pero solapen su lectura, a diferencia
 * de Read Committed (el nivel por defecto de Prisma).
 */
export async function withSerializableRetry<T>(
  db: TenantDb,
  fn: (tx: Parameters<Parameters<TenantDb["$transaction"]>[0]>[0]) => Promise<T>,
  maxRetries = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await db.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      if (!isWriteConflict(e)) throw e;
      lastError = e;
    }
  }
  throw lastError;
}

export { isWriteConflict };
