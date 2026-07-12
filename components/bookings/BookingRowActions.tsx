"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { setBookingStatus, cancelAndRecover } from "@/app/actions/bookings";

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
}: {
  bookingId: string;
  status: string;
  onRecovery?: (r: RecoveryInfo | null) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);

  const act = (fn: () => Promise<unknown>, tag: string) =>
    start(async () => {
      await fn();
      setDone(tag);
      router.refresh();
    });

  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const [showToast, setShowToast] = useState(false);

  const cancel = () => {
    if (!window.confirm("¿Cancelar esta cita? Ruby intentará recuperar el hueco con la lista de espera.")) return;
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
            <div style={{ fontFamily: "var(--font-display)", fontSize: 17, color: "var(--fg-0)" }}>Hueco recuperado por Ruby</div>
            <div style={{ fontSize: 12.5, color: "var(--fg-1)", marginTop: 3 }}>
              Ofrecido a <b>{recovery.clientName}</b> ({recovery.time} con {recovery.barberName.split(" ")[0]})
              {recovery.affinity && <span className="ruby-gold"> · su barbero habitual</span>}. Esperando su confirmación por WhatsApp.
            </div>
          </div>
        </div>
      )}
      {status === "pending" && (
        <button className="ruby-row-action" title="Confirmar" disabled={pending} onClick={() => act(() => setBookingStatus(bookingId, "confirmed"), "c")}>
          <Icon name="check" size={15} stroke={2.2} />
        </button>
      )}
      <button className="ruby-row-action" title="Marcar completada" disabled={pending} onClick={() => act(() => setBookingStatus(bookingId, "completed"), "done")}>
        <Icon name="star" size={15} />
      </button>
      <button className="ruby-row-action" title="No se presentó" disabled={pending} onClick={() => act(() => setBookingStatus(bookingId, "no_show"), "ns")}>
        <Icon name="user" size={15} />
      </button>
      <button className="ruby-row-action" title="Cancelar y recuperar hueco" disabled={pending} onClick={cancel} style={{ color: "var(--danger)" }}>
        <Icon name="x" size={15} stroke={2.2} />
      </button>
    </div>
  );
}
