"use client";
// Controles de /admin/users: alta con contraseña one-time, activar/desactivar,
// reset de contraseña y cierre de sesiones. Confirmaciones y toasts del sistema.
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast, useConfirm } from "@/components/ui/feedback";
import { adminCreateUser, adminUpdateUser, adminResetPassword } from "@/app/admin/users/actions";
import { forceLogoutUser } from "@/app/admin/actions";
import type { PanelRole } from "@/lib/users";

interface TenantOpt { id: string; name: string }

/** Bloque de contraseña one-time (mismo criterio que el alta de barbería). */
function OneTimePassword({ email, password, onClose }: { email: string; password: string; onClose: () => void }) {
  const toast = useToast();
  // Anti-F5: mientras la contraseña esté visible, recargar/cerrar pide confirmación.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return (
    <div className="ruby-card" style={{ borderColor: "var(--border-gold)", background: "var(--gold-soft)" }}>
      <div className="ruby-card-head">
        <h2 className="ruby-card-title">Credenciales de {email}</h2>
        <button className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={onClose}>Ya la he guardado</button>
      </div>
      <p style={{ fontSize: 13, color: "var(--fg-1)", margin: "0 0 8px" }}>
        Apunta la contraseña AHORA — no se volverá a mostrar. Podrás regenerarla desde esta misma página.
      </p>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <code style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.06em", padding: "8px 12px", background: "var(--bg-1)", borderRadius: 8, border: "1px solid var(--border)" }}>{password}</code>
        <button
          className="ruby-btn ruby-btn-secondary ruby-btn-sm"
          onClick={() => { navigator.clipboard.writeText(password).then(() => toast("Contraseña copiada", { kind: "success" })); }}
        >
          Copiar
        </button>
      </div>
    </div>
  );
}

export function UserCreate({ tenants }: { tenants: TenantOpt[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<PanelRole>("owner");
  const [tenantId, setTenantId] = useState("");
  const [oneTime, setOneTime] = useState<{ email: string; password: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setError(null);
      const res = await adminCreateUser({ email, name, role, tenantId: role === "admin" ? null : tenantId || null });
      if (!res.ok) { setError(res.error); return; }
      setOneTime({ email: email.toLowerCase().trim(), password: res.password });
      setEmail(""); setName(""); setOpen(false);
      toast("Usuario creado", { kind: "success" });
      router.refresh();
    });

  if (oneTime) return <OneTimePassword email={oneTime.email} password={oneTime.password} onClose={() => setOneTime(null)} />;

  if (!open) {
    return (
      <button className="ruby-btn ruby-btn-primary" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> Nuevo usuario
      </button>
    );
  }
  return (
    <div className="ruby-card" style={{ width: "100%" }}>
      <div className="ruby-card-head">
        <h2 className="ruby-card-title">Nuevo usuario del panel</h2>
        <button className="ruby-icon-btn" aria-label="Cerrar" onClick={() => setOpen(false)}><Icon name="x" size={16} /></button>
      </div>
      <div className="ruby-inline-form">
        <input className="ruby-input" style={{ flex: 1, minWidth: 180 }} placeholder="email@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
        <input className="ruby-input" style={{ flex: 1, minWidth: 140 }} placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre" />
        <select className="ruby-input" value={role} onChange={(e) => setRole(e.target.value as PanelRole)} aria-label="Rol">
          <option value="owner">Propietario</option>
          <option value="admin">Admin (Recepzia)</option>
        </select>
        {role !== "admin" && (
          <select className="ruby-input" value={tenantId} onChange={(e) => setTenantId(e.target.value)} aria-label="Barbería">
            <option value="">— Elegir barbería</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <button className="ruby-btn ruby-btn-primary" onClick={submit} disabled={pending || !email.trim() || (role !== "admin" && !tenantId)}>
          {pending ? "Creando…" : "Crear"}
        </button>
      </div>
      <p style={{ fontSize: 12, color: "var(--fg-2)", marginTop: 8 }}>
        La contraseña se genera automáticamente y se muestra una única vez.
      </p>
      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}
    </div>
  );
}

export function UserRowActions({ user, isSelf }: { user: { id: string; email: string; active: boolean; role: string }; isSelf: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [oneTime, setOneTime] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggleActive = async () => {
    const ok = await confirm({
      title: user.active ? `¿Desactivar a ${user.email}?` : `¿Reactivar a ${user.email}?`,
      message: user.active ? "No podrá entrar y sus sesiones abiertas se cierran al momento." : "Podrá volver a entrar con su contraseña.",
      confirmLabel: user.active ? "Desactivar" : "Reactivar",
      danger: user.active,
    });
    if (!ok) return;
    start(async () => {
      const res = await adminUpdateUser(user.id, { active: !user.active });
      if (!res.ok) { toast(res.error ?? "No se pudo", { kind: "error" }); return; }
      toast(user.active ? "Cuenta desactivada" : "Cuenta reactivada", { kind: "success" });
      router.refresh();
    });
  };

  const reset = async () => {
    const ok = await confirm({
      title: `¿Regenerar la contraseña de ${user.email}?`,
      message: "La contraseña actual dejará de valer y sus sesiones se cierran. La nueva se muestra una única vez.",
      confirmLabel: "Regenerar",
    });
    if (!ok) return;
    start(async () => {
      const res = await adminResetPassword(user.id);
      if (!res.ok) { toast(res.error ?? "No se pudo", { kind: "error" }); return; }
      setOneTime(res.password);
      router.refresh();
    });
  };

  const logout = async () => {
    const ok = await confirm({ title: `¿Cerrar las sesiones de ${user.email}?`, message: "Tendrá que volver a iniciar sesión en todos sus dispositivos.", confirmLabel: "Cerrar sesiones" });
    if (!ok) return;
    start(async () => {
      const res = await forceLogoutUser(user.id);
      if (!res.ok) { toast(res.error ?? "No se pudo", { kind: "error" }); return; }
      toast("Sesiones cerradas", { kind: "success" });
    });
  };

  if (oneTime) {
    return (
      <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
        <code style={{ fontSize: 13, fontWeight: 700, padding: "4px 8px", background: "var(--gold-soft)", borderRadius: 6, border: "1px solid var(--border-gold)" }}>{oneTime}</code>
        <button className="ruby-btn ruby-btn-secondary ruby-btn-sm" onClick={() => { navigator.clipboard.writeText(oneTime).then(() => toast("Copiada", { kind: "success" })); }}>Copiar</button>
        <button className="ruby-icon-btn" aria-label="Ocultar contraseña" onClick={() => setOneTime(null)}><Icon name="x" size={14} /></button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "flex-end" }}>
      <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={reset} disabled={pending} title="Regenerar contraseña (se muestra una vez)">
        <Icon name="refresh" size={13} /> Contraseña
      </button>
      <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" onClick={logout} disabled={pending} title="Cerrar todas sus sesiones">
        <Icon name="logout" size={13} /> Sesiones
      </button>
      <button
        className="ruby-btn ruby-btn-ghost ruby-btn-sm"
        onClick={toggleActive}
        disabled={pending || isSelf}
        title={isSelf ? "No puedes desactivarte a ti mismo" : user.active ? "Desactivar cuenta" : "Reactivar cuenta"}
        style={{ color: user.active ? "var(--danger)" : undefined }}
      >
        <Icon name={user.active ? "x" : "check"} size={13} /> {user.active ? "Desactivar" : "Reactivar"}
      </button>
    </div>
  );
}
