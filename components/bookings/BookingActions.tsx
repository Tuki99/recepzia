"use client";
import { useBotName } from "@/components/BotName";
// Acciones grandes de la ficha de cita (v4). Mismas acciones de servidor que
// la agenda: confirmar, vino, no vino (con deshacer), repetir y cancelar
// (Ruby ofrece el hueco a la lista de espera).
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { setBookingStatus, cancelAndRecover, duplicateBooking, undoBookingStatus } from "@/app/actions/bookings";

export default function BookingActions({ bookingId, status, clientName, backHref }: { bookingId: string; status: string; clientName: string; backHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const botName = useBotName();
  const open = status === "pending" || status === "confirmed";

  const mark = (next: "completed" | "no_show") =>
    start(async () => {
      const res = await setBookingStatus(bookingId, next);
      if (!(res as { ok: boolean }).ok) { toast("No se pudo guardar", { kind: "error" }); return; }
      toast(next === "completed" ? `${clientName}: terminada` : `${clientName}: no vino`, {
        kind: next === "completed" ? "success" : "warning",
        action: {
          label: "Deshacer",
          onClick: async () => {
            const r = await undoBookingStatus(bookingId, status);
            toast(r.ok ? "Deshecho" : ("error" in r && r.error) || "No se pudo deshacer", { kind: r.ok ? "info" : "error" });
            router.refresh();
          },
        },
      });
      router.refresh();
    });

  const confirmIt = () =>
    start(async () => {
      const res = await setBookingStatus(bookingId, "confirmed");
      toast((res as { ok: boolean }).ok ? "Cita confirmada" : "No se pudo confirmar", { kind: (res as { ok: boolean }).ok ? "success" : "error" });
      router.refresh();
    });

  const repeat = () =>
    start(async () => {
      const res = await duplicateBooking(bookingId);
      if (res.ok) toast(`Repetida: ${"when" in res ? res.when : "próximo hueco"}`, { kind: "success" });
      else toast(res.error || "No se pudo repetir", { kind: "error" });
      router.refresh();
    });

  const cancel = async () => {
    const ok = await confirm({
      title: `¿Cancelar la cita de ${clientName}?`,
      message: `${botName} ofrecerá el hueco a quien esté en la lista de espera.`,
      confirmLabel: "Cancelar cita",
      danger: true,
    });
    if (!ok) return;
    start(async () => {
      const res = (await cancelAndRecover(bookingId)) as { recovered?: { clientName: string; time: string } | null };
      toast(res?.recovered ? `Cancelada. ${botName} ofrece el hueco a ${res.recovered.clientName}.` : "Cita cancelada", { kind: "info" });
      router.push(backHref);
      router.refresh();
    });
  };

  if (!open) {
    return (
      <div className="bk-actions">
        <button className="bk-act is-soft" onClick={repeat} disabled={pending}><Icon name="refresh" size={18} /> Repetir la semana que viene</button>
      </div>
    );
  }

  return (
    <div className="bk-actions">
      {status === "pending" && (
        <button className="bk-act is-primary is-wide" onClick={confirmIt} disabled={pending}><Icon name="check" size={18} /> Confirmar cita</button>
      )}
      <button className={`bk-act ${status === "pending" ? "is-soft" : "is-primary"}`} onClick={() => mark("completed")} disabled={pending}><Icon name="check" size={18} /> Ha venido</button>
      <button
        className="bk-act is-danger"
        disabled={pending}
        onClick={async () => { const ok = await confirm({ title: `¿${clientName} no ha venido?`, message: "Cuenta en su historial de ausencias.", confirmLabel: "No vino" }); if (ok) mark("no_show"); }}
      >
        <Icon name="x" size={18} /> No ha venido
      </button>
      <button className="bk-act is-soft" onClick={repeat} disabled={pending}><Icon name="refresh" size={18} /> Repetir</button>
      <button className="bk-act is-soft" onClick={cancel} disabled={pending}><Icon name="trash" size={18} /> Cancelar cita</button>
      <p className="bk-hint">Al cancelar, {botName} ofrece el hueco a la lista de espera.</p>
    </div>
  );
}
