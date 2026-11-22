"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { createClient } from "@/app/actions/manage";

export default function NewClientForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setErr(null);
      const res = await createClient({ name, phone, email });
      if (!res.ok) {
        setErr(res.error || "Error");
        return;
      }
      setName(""); setPhone(""); setEmail(""); setOpen(false);
      router.refresh();
    });

  if (!open) {
    return (
      <button className="ruby-btn ruby-btn-primary" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> Nuevo cliente
      </button>
    );
  }

  return (
    <div className="ruby-card" style={{ width: "100%" }}>
      <div className="ruby-card-head">
        <h2 className="ruby-card-title">Nuevo cliente</h2>
        <button className="ruby-icon-btn" onClick={() => setOpen(false)}><Icon name="x" size={16} /></button>
      </div>
      {err && <div className="ruby-auth-error" style={{ marginBottom: 12 }}><Icon name="x" size={14} />{err}</div>}
      <div className="ruby-inline-form">
        <input className="ruby-input" style={{ flex: 2, minWidth: 160 }} placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="ruby-input" style={{ flex: 1, minWidth: 140 }} placeholder="+34…" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input className="ruby-input" style={{ flex: 2, minWidth: 160 }} placeholder="Email (opcional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
