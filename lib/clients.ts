// Ruby — lógica core de edición de fichas de cliente (testeable sin sesión).
// Las server actions de app/actions/manage.ts delegan aquí.
import "server-only";
import type { TenantDb } from "./tenant-db";
import { clientUpdateSchema, firstError, type ClientUpdateInput } from "./validation";
import { normalizePhone } from "./phone";

export async function updateClientCore(
  db: TenantDb,
  tenantId: string,
  clientId: string,
  input: ClientUpdateInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = clientUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data;

  const existing = await db.client.findFirst({ where: { id: clientId } });
  if (!existing) return { ok: false, error: "cliente no encontrado" };

  const phone = normalizePhone(data.phone);
  const dup = await db.client.findFirst({ where: { phone, id: { not: clientId } } });
  if (dup) return { ok: false, error: `Ese teléfono ya es de ${dup.name}` };

  let preferredBarberId: string | null = null;
  if (data.preferredBarberId) {
    const barber = await db.barber.findFirst({ where: { id: data.preferredBarberId } });
    if (!barber) return { ok: false, error: "Ese profesional no existe" };
    preferredBarberId = barber.id;
  }

  let birthday: Date | null = null;
  if (data.birthday) {
    const [y, m, d] = data.birthday.split("-").map(Number);
    birthday = new Date(Date.UTC(y, m - 1, d)); // date-only, sin TZ
  }

  await db.client.updateMany({
    where: { id: clientId },
    data: {
      name: data.name,
      phone,
      ...(data.botNotes !== undefined ? { botNotes: data.botNotes.trim().slice(0, 2000) } : {}),
      email: data.email || null,
      notes: (data.notes ?? existing.notes).slice(0, 2000),
      birthday,
      preferredBarberId,
    },
  });
  return { ok: true };
}

export async function toggleClientVipCore(db: TenantDb, clientId: string): Promise<{ ok: boolean; vip?: boolean }> {
  const c = await db.client.findFirst({ where: { id: clientId } });
  if (!c) return { ok: false };
  await db.client.updateMany({ where: { id: clientId }, data: { vip: !c.vip } });
  return { ok: true, vip: !c.vip };
}

/**
 * Borrado COMPLETO de la ficha (derecho de supresión / limpieza): elimina en
 * orden sus esperas, citas, mensajes y conversaciones de WhatsApp, y la ficha.
 * Irreversible — el llamante debe haber confirmado con el usuario. Las citas
 * borradas dejan de contar en métricas históricas: es el comportamiento
 * esperado de "borrar del sistema".
 */
export async function deleteClientCore(db: TenantDb, clientId: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const c = await db.client.findFirst({ where: { id: clientId } });
  if (!c) return { ok: false, error: "cliente no encontrado" };
  const convs = await db.waConversation.findMany({ where: { clientId }, select: { id: true } });
  const convIds = convs.map((x) => x.id);
  await db.$transaction(async (tx) => {
    await tx.waitlist.deleteMany({ where: { clientId } });
    await tx.booking.deleteMany({ where: { clientId } });
    if (convIds.length) {
      await tx.waMessage.deleteMany({ where: { conversationId: { in: convIds } } });
      await tx.waConversation.deleteMany({ where: { id: { in: convIds } } });
    }
    await tx.client.deleteMany({ where: { id: clientId } });
  });
  return { ok: true, name: c.name };
}
