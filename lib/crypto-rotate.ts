// Rotación de ENCRYPTION_KEY: vuelve a cifrar con la clave nueva todo lo que
// está cifrado en BD con la vieja. Usado por scripts/rotate-encryption-key.ts.
//
// Dónde hay secretos cifrados (enc:v1:…):
//   Tenant.waAccessToken, Tenant.waAppSecret  (Meta, por negocio)
//   User.totpSecret                            (verificación en dos pasos)
//   SystemSetting.value                        (claves del panel: SECRET_SETTINGS)
//
// Seguridad: primero se descifra y recifra TODO en memoria y se comprueba la
// vuelta; si un solo valor falla, no se escribe nada. Las escrituras van en una
// única transacción. Nunca devuelve ni imprime valores, solo recuentos.
import type { PrismaClient } from "@prisma/client";
import { decryptSecretWith, encryptSecretWith, isEncrypted } from "./crypto";

export interface RotateStats {
  rotated: number;       // recifrados con la clave nueva
  alreadyNew: number;    // ya estaban con la clave nueva (segunda pasada)
  plain: number;         // secretos de Meta/TOTP aún en texto plano (legado): no se tocan
  byField: Record<string, number>;
  applied: boolean;
}

type Update = { run: (tx: Tx) => Promise<unknown> };
type Tx = Pick<PrismaClient, "tenant" | "user" | "systemSetting">;

export async function rotateEncryptionKey(
  db: PrismaClient,
  oldKey: Buffer,
  newKey: Buffer,
  opts: { apply: boolean }
): Promise<RotateStats> {
  if (oldKey.equals(newKey)) throw new Error("La clave nueva es igual a la vieja");
  const stats: RotateStats = { rotated: 0, alreadyNew: 0, plain: 0, byField: {}, applied: false };
  const updates: Update[] = [];

  // Devuelve el valor recifrado, o null si no hay que tocarlo.
  const reencrypt = (field: string, stored: string | null | undefined): string | null => {
    if (!stored) return null;
    if (!isEncrypted(stored)) { stats.plain++; return null; }
    try { decryptSecretWith(newKey, stored); stats.alreadyNew++; return null; } catch { /* sigue con la vieja */ }
    let plain: string;
    try { plain = decryptSecretWith(oldKey, stored); }
    catch { throw new Error(`No se puede descifrar ${field} ni con la clave vieja ni con la nueva. No se ha escrito nada.`); }
    const fresh = encryptSecretWith(newKey, plain);
    if (decryptSecretWith(newKey, fresh) !== plain) throw new Error(`Comprobación fallida en ${field}. No se ha escrito nada.`);
    stats.rotated++;
    stats.byField[field] = (stats.byField[field] || 0) + 1;
    return fresh;
  };

  for (const t of await db.tenant.findMany({ select: { id: true, waAccessToken: true, waAppSecret: true } })) {
    const data: Record<string, string> = {};
    const a = reencrypt("Tenant.waAccessToken", t.waAccessToken); if (a) data.waAccessToken = a;
    const b = reencrypt("Tenant.waAppSecret", t.waAppSecret); if (b) data.waAppSecret = b;
    if (Object.keys(data).length) updates.push({ run: (tx) => tx.tenant.update({ where: { id: t.id }, data }) });
  }
  for (const u of await db.user.findMany({ select: { id: true, totpSecret: true } })) {
    const v = reencrypt("User.totpSecret", u.totpSecret);
    if (v) updates.push({ run: (tx) => tx.user.update({ where: { id: u.id }, data: { totpSecret: v } }) });
  }
  for (const s of await db.systemSetting.findMany({ select: { key: true, value: true } })) {
    // La mayoría de ajustes no son secretos (modelos, costes…): solo cuentan los cifrados.
    if (!isEncrypted(s.value)) continue;
    const v = reencrypt(`SystemSetting(${s.key})`, s.value);
    if (v) updates.push({ run: (tx) => tx.systemSetting.update({ where: { key: s.key }, data: { value: v } }) });
  }

  if (opts.apply && updates.length) {
    await db.$transaction(async (tx) => { for (const u of updates) await u.run(tx as Tx); });
    stats.applied = true;
  }
  return stats;
}
