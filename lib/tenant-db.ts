// Ruby — capa de datos con AISLAMIENTO por tenant.
// tenantDb(tenantId) devuelve un cliente Prisma extendido que fuerza tenantId
// en cada operación de los modelos con tenant. Garantía: ninguna consulta puede
// leer/escribir datos de otra barbería, aunque el where se olvide del filtro.
import "server-only";
import { prisma } from "./db";

// Modelos que llevan tenantId y deben aislarse. (BarberService va por barbero;
// Tenant lo gestiona el admin con el cliente base.)
const SCOPED = new Set([
  "User",
  "Barber",
  "Service",
  "Schedule",
  "ScheduleException",
  "Client",
  "Booking",
  "Waitlist",
  "WaConversation",
  "WaMessage",
  "AuditLog",
]);

export function tenantDb(tenantId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !SCOPED.has(model)) return query(args);
          const a = args as { where?: Record<string, unknown>; data?: unknown };
          switch (operation) {
            case "findFirst":
            case "findFirstOrThrow":
            case "findUnique": // política: usar findFirst; si llega findUnique lo tratamos como filtro
            case "findUniqueOrThrow":
            case "findMany":
            case "count":
            case "aggregate":
            case "groupBy":
            case "updateMany":
            case "deleteMany":
              a.where = { ...(a.where || {}), tenantId };
              break;
            case "create":
              a.data = { ...(a.data as Record<string, unknown>), tenantId };
              break;
            case "createMany":
              if (Array.isArray(a.data)) a.data = a.data.map((d) => ({ ...(d as Record<string, unknown>), tenantId }));
              break;
            // update/delete/upsert de registro único: Prisma exige un where único
            // (por id), donde NO se puede añadir tenantId como filtro. Permitirlos
            // dejaría leer/escribir/borrar registros de OTRA barbería por id. Se
            // prohíben explícitamente (fail-fast) para que el aislamiento no dependa
            // de una convención: usa updateMany/deleteMany, que sí inyectan tenantId.
            case "update":
            case "delete":
            case "upsert":
              throw new Error(
                `tenantDb: operación '${operation}' de registro único no permitida en el modelo aislado '${model}'. ` +
                  `Usa ${operation === "delete" ? "deleteMany" : "updateMany"} (inyecta tenantId) ` +
                  `o el cliente base 'prisma' para modelos globales.`
              );
          }
          return query(args);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof tenantDb>;
