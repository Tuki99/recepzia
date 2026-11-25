// Ruby — notificaciones del panel. Sin infraestructura nueva: el AuditLog ya
// registra todo lo que pasa; aquí se filtra lo que le importa al dueño y se
// convierte en items de campana. El "no visto" se corta por User.notifSeenAt.
import "server-only";
import { prisma } from "./db";

export interface NotificationItem {
  id: string;
  icon: string; // nombre de Icon del design system
  text: string;
  href: string;
  at: string; // ISO
  unseen: boolean;
}

// action del AuditLog → cómo se presenta. Lo que no está aquí no notifica.
const NOTIFIABLE: Record<string, { icon: string; href: string; label: (summary: string) => string }> = {
  "booking.created": { icon: "calendar", href: "/dashboard/bookings", label: (s) => `Nueva cita · ${s.replace(/^Cita por WhatsApp \(IA\) · /, "").replace(/^Asistente IA · /, "")}` },
  "booking.cancelled": { icon: "x", href: "/dashboard/bookings", label: (s) => `Cita cancelada · ${s}` },
  "booking.no_show": { icon: "user", href: "/dashboard/bookings", label: (s) => `No-show · ${s}` },
  "gap.recovered": { icon: "bell", href: "/dashboard/waitlist", label: (s) => `Hueco ofrecido a la lista de espera · ${s}` },
  "gap.filled": { icon: "gem", href: "/dashboard/bookings", label: (s) => `💰 Hueco recuperado · ${s}` },
  "waitlist.added": { icon: "clock", href: "/dashboard/waitlist", label: (s) => `Nuevo en lista de espera · ${s.replace(/^Lista de espera por WhatsApp \(IA\) · /, "")}` },
  "bot.paused": { icon: "pause", href: "/dashboard/whatsapp?f=manual", label: (s) => `🤚 Un chat espera atención humana · ${s.replace(/^Paso a humano \(IA\) · /, "")}` },
  "client.autoblock": { icon: "x", href: "/dashboard/clients", label: (s) => `Cliente bloqueado por faltas de respeto · ${s.replace(/^Bloqueo automático por abuso · /, "")}` },
  "digest.failed": { icon: "bolt", href: "/dashboard/settings", label: (s) => s },
};

export async function getNotifications(tenantId: string, seenAt: Date | null, take = 12): Promise<{ items: NotificationItem[]; unseenCount: number }> {
  const rows = await prisma.auditLog.findMany({
    where: { tenantId, action: { in: Object.keys(NOTIFIABLE) } },
    orderBy: { createdAt: "desc" },
    take,
  });
  const cut = seenAt?.getTime() ?? 0;
  const items = rows.map((r) => {
    const def = NOTIFIABLE[r.action]!;
    return {
      id: r.id,
      icon: def.icon,
      text: def.label(r.summary),
      href: def.href,
      at: r.createdAt.toISOString(),
      unseen: r.createdAt.getTime() > cut,
    };
  });
  return { items, unseenCount: items.filter((i) => i.unseen).length };
}
