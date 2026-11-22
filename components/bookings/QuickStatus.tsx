"use client";
// Un toque desde la agenda: "vino" (completa y suma sellos) o "no vino".
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { setBookingStatus, undoBookingStatus } from "@/app/actions/bookings";

export default function QuickStatus({ bookingId, clientName, status: currentStatus = "confirmed", size = "sm", doneLabel = "Vino" }: { bookingId: string; clientName: string; status?: string; size?: "sm" | "lg"; doneLabel?: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, start] = useTransition();

  const mark = (status: "completed" | "no_show") =>
    start(async () => {
      const res = await setBookingStatus(bookingId, status);
      if (!res.ok) { toast(("error" in res && res.error) || "No se pudo", { kind: "error" }); return; }
      toast(status === "completed" ? `${clientName} · cobrada ✓` : `${clientName} · no vino`, {
        kind: status === "completed" ? "success" : "warning",
        action: {
          label: "Deshacer",
          onClick: async () => {
            const r = await undoBookingStatus(bookingId, currentStatus);
            toast(r.ok ? "Deshecho" : ("error" in r && r.error) || "No se pudo deshacer", { kind: r.ok ? "info" : "error" });
            router.refresh();
          },
        },
      });
      router.refresh();
    });

  return (
    <span className={size === "lg" ? "ruby-qs ruby-qs-lg" : "ruby-qs"}>
      <button
        className="ruby-qs-btn is-ok"
        title="Vino — completar y sumar visita"
        aria-label={`Completar la cita de ${clientName}`}
        disabled={pending}
        onClick={() => mark("completed")}
      >
        <Icon name="check" size={16} /><span>{doneLabel}</span>
      </button>
      <button
        className="ruby-qs-btn is-no"
        title="No vino"
        aria-label={`Marcar como no presentado a ${clientName}`}
        disabled={pending}
        onClick={async () => { const ok = await confirm({ title: `¿${clientName} no ha venido?`, message: "Se marca como no presentado y cuenta en su historial.", confirmLabel: "No vino" }); if (ok) mark("no_show"); }}
      >
        <Icon name="x" size={16} /><span>No vino</span>
      </button>
    </span>
  );
}
