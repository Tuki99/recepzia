// Ruby — fidelidad "sellos por visitas": cada N visitas completadas, premio.
// Sin estado nuevo por cliente: los sellos se DERIVAN de Client.visits
// (visits % target), así no hay contadores que se desincronicen. La visita
// que completa la tarjeta canjea el premio y el ciclo empieza de cero.
import "server-only";
import type { TenantDb } from "./tenant-db";

export interface LoyaltyConfig {
  enabled: boolean;
  target: number; // Nª visita con premio (>= 2)
  reward: string; // ej. "Corte gratis"
}

export function loyaltyConfig(t: { loyaltyEnabled: boolean; loyaltyTarget: number; loyaltyReward: string }): LoyaltyConfig {
  const target = Math.trunc(t.loyaltyTarget);
  if (!Number.isFinite(target) || target < 2) return { enabled: false, target: 10, reward: t.loyaltyReward };
  return { enabled: t.loyaltyEnabled, target, reward: t.loyaltyReward };
}

/** Sellos actuales en la tarjeta en curso. */
export function stamps(visits: number, target: number): number {
  if (target < 2) return 0;
  return Math.max(0, visits) % target;
}

/** ¿Su PRÓXIMA visita completa la tarjeta (toca premio)? */
export function nextVisitIsReward(visits: number, target: number): boolean {
  if (target < 2) return false;
  return stamps(visits, target) === target - 1;
}

/**
 * Acumulación al completar una cita (extraído de setBookingStatus para poder
 * testearlo): visita +1, gasto, puntos (1 por euro) y última visita.
 */
/** Deshace exactamente lo que sumó accrueVisit (para el «Deshacer» del panel). */
export async function revertVisit(db: TenantDb, clientId: string, priceCents: number): Promise<void> {
  await db.client.updateMany({
    where: { id: clientId, visits: { gt: 0 } },
    data: {
      visits: { decrement: 1 },
      totalSpentCents: { decrement: priceCents },
      points: { decrement: Math.round(priceCents / 100) },
    },
  });
}

export async function accrueVisit(db: TenantDb, clientId: string, priceCents: number): Promise<void> {
  await db.client.updateMany({
    where: { id: clientId },
    data: {
      visits: { increment: 1 },
      totalSpentCents: { increment: priceCents },
      points: { increment: Math.round(priceCents / 100) },
      lastVisitAt: new Date(),
    },
  });
}
