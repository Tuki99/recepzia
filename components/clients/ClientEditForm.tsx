"use client";
// Edición de la ficha de cliente (solo owner). Patrón de SettingsForm:
// estado local + server action + error inline + refresh.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateClient, toggleClientVip, toggleClientBlock, deleteClient } from "@/app/actions/manage";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Icon } from "@/components/ui";

interface Props {
  client: {
    id: string;
    name: string;
    phone: string;
    email: string;
    notes: string;
    birthday: string; // "YYYY-MM-DD" | ""
    preferredBarberId: string; // id | ""
    botNotes: string;
    vip: boolean;
    blocked: boolean;
  };
  barbers: { id: string; name: string }[];
}

export default function ClientEditForm({ client, barbers }: Props) {
  const [f, setF] = useState({ ...client });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();

  const set = (k: keyof typeof f, v: string) => { setF((p) => ({ ...p, [k]: v })); setSaved(false); };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const res = await updateClient(client.id, {
        name: f.name, phone: f.phone, email: f.email,
        notes: f.notes, birthday: f.birthday || null, preferredBarberId: f.preferredBarberId || null,
        botNotes: f.botNotes,
      });
      if (!res.ok) { setError(("error" in res && res.error) || "No se pudo guardar"); return; }
      setSaved(true);
      router.refresh();
    });
  };

  const vip = () => startTransition(async () => { await toggleClientVip(client.id); router.refresh(); });

  // El confirm va FUERA de la transition (mismo patrón que LeadsWorkspace):
  // dentro, el diálogo queda atrapado por la propia transition y nunca se pinta.
  const remove = async () => {
    const ok = await confirm({
      title: "¿Eliminar la ficha por completo?",
      message: `Se borrarán TODOS los datos de ${client.name}: sus citas (también las pasadas), su lista de espera y sus conversaciones de WhatsApp. Esta acción es IRREVERSIBLE.`,
      confirmLabel: "Eliminar definitivamente",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteClient(client.id);
      if (!res.ok) { setError(("error" in res && res.error) || "No se pudo eliminar"); return; }
      toast("Ficha eliminada");
      router.push("/dashboard/clients");
      router.refresh();
    });
  };

  const block = async () => {
    const ok = await confirm({
      title: client.blocked ? "¿Desbloquear cliente?" : "¿Bloquear cliente?",
      message: client.blocked
        ? "Podrá volver a reservar por WhatsApp y desde el panel."
        : "No podrá reservar. Úsalo para no-shows repetidos o abusos.",
      confirmLabel: client.blocked ? "Desbloquear" : "Bloquear",
    });
    if (!ok) return;
    startTransition(async () => {
      await toggleClientBlock(client.id);
      toast(client.blocked ? "Cliente desbloqueado" : "Cliente bloqueado");
      router.refresh();
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="ruby-grid ruby-grid-2" style={{ gap: 12 }}>
        <div className="ruby-field"><label>Nombre y apellidos</label><input className="ruby-input" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="ruby-field"><label>Teléfono</label><input className="ruby-input" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></div>
        <div className="ruby-field"><label>Email</label><input className="ruby-input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="—" /></div>
        <div className="ruby-field"><label>Cumpleaños</label><input className="ruby-input" type="date" value={f.birthday} onChange={(e) => set("birthday", e.target.value)} /></div>
        <div className="ruby-field" style={{ gridColumn: "1 / -1" }}>
          <label>Profesional habitual</label>
          <select className="ruby-input" value={f.preferredBarberId} onChange={(e) => set("preferredBarberId", e.target.value)}>
            <option value="">— Sin preferencia</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div className="ruby-field" style={{ gridColumn: "1 / -1" }}>
          <label>Notas (visibles para el equipo)</label>
          <textarea className="ruby-input" rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Ej. al 2 con degradado, alérgico a X producto…" />
        </div>
        <div className="ruby-field" style={{ gridColumn: "1 / -1" }}>
          <label>Lo que recuerda tu recepcionista (aprendido en conversaciones — puedes corregirlo o borrarlo)</label>
          <textarea className="ruby-input" rows={3} value={f.botNotes} onChange={(e) => set("botNotes", e.target.value)} placeholder="Aún no ha apuntado nada." />
        </div>
      </div>

      {error && <div style={{ color: "var(--danger)", fontSize: 12.5 }}>{error}</div>}

      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button className="ruby-btn ruby-btn-primary" onClick={save} disabled={pending}>
          <Icon name="check" size={15} /> {saved ? "Guardado ✓" : "Guardar cambios"}
        </button>
        <button className="ruby-btn ruby-btn-ghost" onClick={vip} disabled={pending}>
          <Icon name="star" size={15} /> {client.vip ? "Quitar VIP" : "Marcar VIP"}
        </button>
        <button className="ruby-btn ruby-btn-ghost" onClick={block} disabled={pending} style={{ color: client.blocked ? undefined : "var(--danger)" }}>
          <Icon name="x" size={15} /> {client.blocked ? "Desbloquear" : "Bloquear"}
        </button>
        <button className="ruby-btn ruby-btn-ghost" onClick={remove} disabled={pending} style={{ color: "var(--danger)", marginLeft: "auto" }}>
          <Icon name="x" size={15} /> Eliminar ficha
        </button>
      </div>
    </div>
  );
}
