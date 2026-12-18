"use client";
import { useBotName } from "@/components/BotName";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { setBookingStatus, cancelAndRecover, duplicateBooking, undoBookingStatus } from "@/app/actions/bookings";

interface RecoveryInfo {
  clientName: string;
  barberName: string;
  time: string;
  affinity: boolean;
}

export default function BookingRowActions({
  bookingId,
  status,
  onRecovery,
  withLabels = false,
}: {
  bookingId: string;
  status: string;
  onRecovery?: (r: RecoveryInfo | null) => void;
  /** Modo card táctil: icono + texto (en tabla queda solo el icono con title) */
  withLabels?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const botName = useBotName();
  const [done, setDone] = useState<string | null>(null);

  const act = (fn: () => Promise<unknown>, tag: string) =>
    start(async () => {
      await fn();
      setDone(tag);
      router.refresh();
    });

  // Marca completada/no vino con opción de deshacer (recupera el estado previo)
  const markUndoable = (next: "completed" | "no_show") =>
    start(async () => {
      const prev = status; // pending | confirmed
      const res = await setBookingStatus(bookingId, next);
      if (!(res as { ok: boolean }).ok) { toast("No se pudo", { kind: "error" }); return; }
      toast(next === "completed" ? "Cobrada ✓" : "No vino", {
        kind: next === "completed" ? "success" : "warning",
        action: {
          label: "Deshacer",
          onClick: async () => {
            const r = await undoBookingStatus(bookingId, prev);
            toast(r.ok ? "Deshecho" : ("error" in r && r.error) || "No se pudo deshacer", { kind: r.ok ? "info" : "error" });
            router.refresh();
          },
        },
      });
      router.refresh();
    });

  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const [showToast, setShowToast] = useState(false);

  const confirm = useConfirm();
  const toast = useToast();

  const repeat = () =>
    start(async () => {
      const res = await duplicateBooking(bookingId);
      if (res.ok) toast(`Repetida para el ${"when" in res ? res.when : "próximo hueco"}`, { kind: "success" });
      else toast(res.error || "No se pudo repetir", { kind: "error" });
      router.refresh();
    });

  const cancel = async () => {
    const ok = await confirm({
      title: "¿Cancelar esta cita?",
      message: `${botName} intentará recuperar el hueco ofreciéndoselo a la lista de espera.`,
      confirmLabel: "Cancelar cita",
      danger: true,
    });
    if (!ok) return;
    start(async () => {
      const res = (await cancelAndRecover(bookingId)) as { recovered: RecoveryInfo | null };
      onRecovery?.(res?.recovered ?? null);
      if (res?.recovered) {
        setRecovery(res.recovered);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 7000);
      }
      router.refresh();
    });
  };

  if (status === "cancelled" || status === "completed" || status === "no_show") {
    return <span className="ruby-badge ruby-badge-muted ruby-badge-sm">—</span>;
  }

  return (
    <div className="ruby-row-actions" style={{ opacity: 1 }}>
      {showToast && recovery && (
        <div
          style={{
            position: "fixed", right: 24, bottom: 24, zIndex: 200, width: "min(360px, 90vw)",
            background: "var(--bg-1)", border: "1px solid var(--ruby)", borderRadius: 14,
            padding: "16px 18px", boxShadow: "var(--shadow-pop)", display: "flex", gap: 12, alignItems: "flex-start",
          }}
        >
          <div style={{ width: 38, height: 38, borderRadius: 11, background: "var(--ruby)", color: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Icon name="sparkle" size={20} />
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 17, color: "var(--fg-0)" }}>Hueco recuperado por {botName}</div>
            <div style={{ fontSize: 12.5, color: "var(--fg-1)", marginTop: 3 }}>
              Ofrecido a <b>{recovery.clientName}</b> ({recovery.time} con {recovery.barberName.split(" ")[0]})
              {recovery.affinity && <span className="ruby-gold"> · su profesional habitual</span>}. Esperando su confirmación por WhatsApp.
            </div>
          </div>
        </div>
      )}
      {status === "pending" && (
        <button className="ruby-row-action" title="Confirmar" disabled={pending} onClick={() => act(() => setBookingStatus(bookingId, "confirmed"), "c")}>
          <Icon name="check" size={15} stroke={2.2} />{withLabels && <span>Confirmar</span>}
        </button>
      )}
      <button className="ruby-row-action" title="Vino: marcar como terminada" disabled={pending} onClick={() => markUndoable("completed")}>
        <Icon name="star" size={15} />{withLabels && <span>Vino</span>}
      </button>
      <button className="ruby-row-action" title="No se presentó" disabled={pending} onClick={() => markUndoable("no_show")}>
        <Icon name="user" size={15} />{withLabels && <span>No vino</span>}
      </button>
      <button className="ruby-row-action" title="Repetir la semana que viene, mismo hueco" disabled={pending} onClick={repeat}>
        <Icon name="refresh" size={15} />{withLabels && <span>Repetir</span>}
      </button>
      <button className="ruby-row-action" title="Cancelar y recuperar hueco" disabled={pending} onClick={cancel} style={{ color: "var(--danger)" }}>
        <Icon name="x" size={15} stroke={2.2} />{withLabels && <span>Cancelar</span>}
      </button>
    </div>
  );
}
