// Bandeja de Ruby (v5): lista de chats a la izquierda y el chat abierto a la
// derecha, sin cambiar de pantalla. En el móvil, la lista y el chat son dos
// pantallas: /dashboard/whatsapp (lista) y /dashboard/whatsapp/[id] (chat).
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRoleInTenant } from "@/lib/ctx";
import { botNameOf } from "@/lib/receptionist";
import { Avatar, Badge, Icon, EmptyState } from "@/components/ui";
import ThreadComposer from "@/components/whatsapp/ThreadComposer";
import { renderRichText } from "@/lib/richtext";
import { fmtTime } from "@/lib/constants";
import { ymdInTz, dayBoundsTz } from "@/lib/dates";

const KIND_LABEL: Record<string, string> = { manual: "Tú", system: "{bot} · aviso", ai: "{bot}" };
const FILTERS = [
  { key: "", label: "Todas" },
  { key: "unread", label: "Sin leer" },
  { key: "manual", label: "Atiendes tú" },
] as const;

export default async function Inbox({ selectedId, filter = "" }: { selectedId: string | null; filter?: string }) {
  const { db, tenant } = await requireRoleInTenant("owner");
  const botName = botNameOf(tenant);
  const tz = tenant.timezone;
  const today = dayBoundsTz(ymdInTz(new Date(), tz), tz);
  const f = filter === "unread" || filter === "manual" ? filter : "";
  const where = f === "manual" ? { botPaused: true } : f === "unread" ? { unread: { gt: 0 } } : {};

  const [list, unreadCount, manualCount, chatsToday, bookedToday] = await Promise.all([
    db.waConversation.findMany({
      where,
      include: { client: { select: { name: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { lastMessageAt: "desc" },
      take: 50,
    }),
    db.waConversation.count({ where: { unread: { gt: 0 } } }),
    db.waConversation.count({ where: { botPaused: true } }),
    db.waConversation.count({ where: { lastMessageAt: { gte: today.start } } }),
    db.booking.count({ where: { source: "whatsapp", createdAt: { gte: today.start } } }),
  ]);
  const counts: Record<string, number> = { unread: unreadCount, manual: manualCount };

  // En el PC, sin chat elegido se abre el más reciente (sin marcarlo como leído).
  const activeId = selectedId ?? list[0]?.id ?? null;
  const conv = activeId
    ? await db.waConversation.findFirst({
        where: { id: activeId },
        include: { client: true, messages: { orderBy: { createdAt: "desc" }, take: 200 } },
      })
    : null;
  if (selectedId && !conv) notFound();
  if (selectedId && conv && conv.unread > 0) {
    await db.waConversation.updateMany({ where: { id: conv.id }, data: { unread: 0 } });
  }

  const qs = f ? `?f=${f}` : "";
  const fmt = new Intl.DateTimeFormat("es-ES", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const name = conv ? conv.client?.name || conv.phone : "";

  return (
    <div className={`rb-inbox ${selectedId ? "has-thread" : ""}`}>
      <aside className="rb-list" aria-label="Conversaciones">
        <div className="rb-stats">
          <span><b className="ruby-num">{chatsToday}</b> chats hoy</span>
          <span><b className="ruby-num">{bookedToday}</b> {bookedToday === 1 ? "cita cerrada" : "citas cerradas"} por {botName} hoy</span>
        </div>
        <nav className="rb-filters" aria-label="Filtrar conversaciones">
          {FILTERS.map((x) => (
            <Link
              key={x.key}
              href={x.key ? `/dashboard/whatsapp?f=${x.key}` : "/dashboard/whatsapp"}
              className={`rb-filter ${f === x.key ? "is-active" : ""}`}
              aria-current={f === x.key ? "page" : undefined}
            >
              {x.label}
              {x.key && counts[x.key] ? <span className="rb-filter-n">{counts[x.key]}</span> : null}
            </Link>
          ))}
        </nav>
        <div className="rb-list-scroll">
          {list.map((c) => {
            const last = c.messages[0];
            const n = c.client?.name || c.phone;
            return (
              <Link
                key={c.id}
                href={`/dashboard/whatsapp/${c.id}${qs}`}
                className={`rb-item ${c.id === activeId ? "is-active" : ""} ${c.unread > 0 ? "is-unread" : ""}`}
                aria-current={c.id === activeId ? "true" : undefined}
              >
                <Avatar name={n} initials={c.client?.name ? undefined : c.phone.slice(-2)} size={40} online={!c.botPaused} />
                <span className="rb-item-main">
                  <span className="rb-item-top">
                    <span className="rb-item-name">{n}</span>
                    <span className="rb-item-time">{fmtTime(c.lastMessageAt)}</span>
                  </span>
                  <span className="rb-item-prev">
                    {c.botPaused && <span className="rb-tag">Tú</span>}
                    {last ? (last.direction === "out" ? `${botName}: ` : "") + last.body.replace(/[*_]/g, "") : "Sin mensajes"}
                  </span>
                </span>
                {c.unread > 0 && <span className="rb-item-n">{c.unread}</span>}
              </Link>
            );
          })}
          {list.length === 0 && (
            <EmptyState compact image={null} icon="whatsapp" title={f ? "Nada por aquí" : "Aún no hay conversaciones"}>
              {f ? "No hay chats con este filtro." : `Cuando un cliente escriba a tu WhatsApp aparecerá aquí. Puedes probar a ${botName} en «Probar a ${botName}».`}
            </EmptyState>
          )}
        </div>
      </aside>

      <section className="rb-thread" aria-label={conv ? `Chat con ${name}` : "Chat"}>
        {conv ? (
          <>
            <header className="rb-thread-head">
              <Link href={`/dashboard/whatsapp${qs}`} className="rb-back" aria-label="Volver a las conversaciones">
                <Icon name="chevronL" size={20} />
              </Link>
              <Avatar name={name} initials={conv.client?.name ? undefined : conv.phone.slice(-2)} size={40} online={!conv.botPaused} />
              <div className="rb-thread-who">
                <span className="rb-thread-name">{name}</span>
                <span className="rb-thread-sub">
                  {conv.phone}
                  {conv.client && (
                    <>
                      {" · "}
                      <Link href={`/dashboard/clients/${conv.client.id}`} className="ruby-linklike">ver ficha</Link>
                    </>
                  )}
                </span>
              </div>
              <span className="rb-thread-badges">
                {conv.client?.blocked && <Badge color="danger" icon="x" size="sm">Bloqueado</Badge>}
                {conv.botPaused ? <Badge color="warning" icon="pause" size="sm">Atiendes tú</Badge> : <Badge color="success" size="sm">{botName} atiende</Badge>}
              </span>
            </header>

            {/* column-reverse: el chat arranca abajo, en el último mensaje */}
            <div className="rb-thread-scroll">
              {conv.messages.map((m) => {
                const mine = m.direction === "out";
                return (
                  <div key={m.id} className={`ruby-bubble-row${mine ? " is-mine" : ""}`}>
                    <div className={`ruby-bubble${mine ? " is-mine" : ""} ${m.kind === "manual" ? "is-manual" : ""}`}>
                      <div>{renderRichText(m.body)}</div>
                      <div className="ruby-bubble-meta">{mine ? `${(KIND_LABEL[m.kind] || "{bot}").replace("{bot}", botName)} · ` : ""}{fmt.format(m.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
              {conv.messages.length === 0 && (
                <EmptyState compact image={null} icon="chat" title="Sin mensajes todavía">
                  Puedes escribirle tú desde aquí; llegará a su WhatsApp.
                </EmptyState>
              )}
            </div>

            <ThreadComposer conversationId={conv.id} botPaused={conv.botPaused} />
          </>
        ) : (
          <div className="rb-thread-empty">
            <EmptyState compact image={null} icon="chat" title="Elige una conversación">
              Aquí verás el chat completo y podrás contestar tú.
            </EmptyState>
          </div>
        )}
      </section>
    </div>
  );
}
