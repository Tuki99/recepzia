"use client";
// Panel "Sistema" de /admin/settings: IA (proveedores, modelos, límite) y
// claves API write-only. Cambios efectivos en ≤30s sin reiniciar el servicio.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { linkSystemTelegram, testSystemTelegram, testSystemSmtp, saveSystemSetting } from "@/app/admin/settings/actions";

export interface SettingView {
  key: string;
  label: string;
  source: "panel" | "env" | "none";
  hint: string;
  secret?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
}

function SourceBadge({ source }: { source: SettingView["source"] }) {
  if (source === "panel") return <span className="ruby-badge ruby-badge-gold" style={{ fontSize: 10 }}>panel</span>;
  if (source === "env") return <span className="ruby-badge ruby-badge-muted" style={{ fontSize: 10 }}>servidor</span>;
  return <span className="ruby-badge ruby-badge-danger" style={{ fontSize: 10 }}>sin valor</span>;
}

function SettingRow({ s }: { s: SettingView }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState(s.secret ? "" : s.source === "panel" ? s.hint : "");
  const [pending, start] = useTransition();

  const save = (v: string) =>
    start(async () => {
      const res = await saveSystemSetting(s.key, v);
      if (!res.ok) { toast(res.error ?? "No se pudo guardar", { kind: "error" }); return; }
      toast(`${s.label} guardado — activo en menos de 30s`, { kind: "success" });
      if (s.secret) setValue("");
      router.refresh();
    });

  return (
    <div className="ruby-wl-row" style={{ alignItems: "center" }}>
      <div style={{ flex: "0 0 220px", minWidth: 160 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--fg-0)" }}>{s.label}</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
          <SourceBadge source={s.source} />
          {s.hint && <span style={{ fontSize: 11.5, color: "var(--fg-2)", fontFamily: "var(--font-mono)" }}>{s.hint}</span>}
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", gap: 8, alignItems: "center", minWidth: 220 }}>
        {s.options ? (
          <select
            className="ruby-input"
            value={s.source === "panel" ? s.hint : ""}
            aria-label={s.label}
            onChange={(e) => save(e.target.value)}
            disabled={pending}
          >
            <option value="">— del servidor ({s.source === "env" ? s.hint || "sin valor" : "sin valor"})</option>
            {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : (
          <>
            <input
              className="ruby-input"
              type={s.secret ? "password" : "text"}
              placeholder={s.secret ? "Pegar clave nueva (write-only)…" : s.placeholder || "Valor…"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-label={s.label}
              autoComplete="off"
            />
            <button className="ruby-btn ruby-btn-secondary ruby-btn-sm" disabled={pending || (s.secret && !value.trim())} onClick={() => save(value.trim())}>
              {pending ? "…" : "Guardar"}
            </button>
            {s.source === "panel" && (
              <button className="ruby-btn ruby-btn-ghost ruby-btn-sm" disabled={pending} title="Quitar el valor del panel y volver al del servidor" onClick={() => save("")}>
                Volver a servidor
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SystemSettingsPanel({ settings, cuenta }: { settings: SettingView[]; cuenta?: React.ReactNode }) {
  const [tab, setTab] = useState<"ia" | "claves" | "correo" | "telegram" | "cuenta">("ia");
  const ia = settings.filter((s) => !s.secret && !s.key.startsWith("smtp."));
  const smtp = settings.filter((s) => s.key.startsWith("smtp."));
  const tg = settings.filter((s) => s.key.startsWith("telegram."));
  const keys = settings.filter((s) => s.secret && !s.key.startsWith("smtp.") && !s.key.startsWith("telegram."));
  const TABS = [
    { k: "ia" as const, l: "Inteligencia artificial" },
    { k: "claves" as const, l: "Claves API" },
    { k: "correo" as const, l: "Correo" },
    { k: "telegram" as const, l: "Telegram" },
    { k: "cuenta" as const, l: "Cuenta" },
  ];
  return (
    <>
      <div className="ruby-segmented ruby-settings-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} className={tab === t.k ? "is-active" : ""} onClick={() => setTab(t.k)}>{t.l}</button>
        ))}
      </div>
      <section className="ruby-card" style={{ display: tab === "ia" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Inteligencia artificial</h2>
            <p className="ruby-card-sub">Proveedores, modelos y límite de gasto. Sin reinicios: activo en ≤30s.</p>
          </div>
        </div>
        {ia.map((s) => <SettingRow key={s.key} s={s} />)}
      </section>
      <section className="ruby-card" style={{ display: tab === "claves" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Claves API</h2>
            <p className="ruby-card-sub">Write-only: se guardan cifradas, solo se muestran los últimos 4 caracteres.</p>
          </div>
          <Icon name="shield" size={18} />
        </div>
        {keys.map((s) => <SettingRow key={s.key} s={s} />)}
      </section>
      <section className="ruby-card" style={{ display: tab === "correo" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Correo del sistema (SMTP)</h2>
            <p className="ruby-card-sub">Con qué buzón envía Recepzia las recuperaciones, alertas y resúmenes. La contraseña se guarda cifrada. Activo en ≤30s.</p>
          </div>
          <Icon name="mail" size={18} />
        </div>
        {smtp.map((s) => <SettingRow key={s.key} s={s} />)}
        <SmtpTestButton />
      </section>
      <section className="ruby-card" style={{ display: tab === "telegram" ? undefined : "none" }}>
        <div className="ruby-card-head">
          <div>
            <h2 className="ruby-card-title">Telegram</h2>
            <p className="ruby-card-sub">Alertas de sistema y /status en tu móvil. Pega el token del bot, guarda, y pulsa «Vincular mi Telegram».</p>
          </div>
          <Icon name="send" size={18} />
        </div>
        {tg.map((s) => <SettingRow key={s.key} s={s} />)}
        <TelegramControls />
      </section>
      <div style={{ display: tab === "cuenta" ? undefined : "none" }}>
        {cuenta}
      </div>
    </>
  );
}

function SmtpTestButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button
        className="ruby-btn ruby-btn-secondary"
        disabled={pending}
        onClick={() => start(async () => {
          setMsg(null);
          const r = await testSystemSmtp();
          setMsg(r.ok ? "✅ Conexión y envío de prueba correctos — revisa tu buzón" : `❌ ${r.error}`);
        })}
      >
        {pending ? "Probando…" : "Probar envío"}
      </button>
      {msg && <span style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}

function TelegramControls() {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="ruby-btn ruby-btn-secondary" disabled={pending}
          onClick={() => start(async () => { setMsg(null); const r = await linkSystemTelegram(); if (r.ok && "link" in r && r.link) setLink(r.link); else setMsg(`❌ ${("error" in r && r.error) || "No se pudo"}`); })}>
          {pending ? "Activando…" : "Vincular mi Telegram"}
        </button>
        <button className="ruby-btn ruby-btn-ghost" disabled={pending}
          onClick={() => start(async () => { const r = await testSystemTelegram(); setMsg(r.ok ? "✅ Aviso de prueba enviado — mira Telegram" : `❌ ${("error" in r && r.error) || "No se pudo"}`); })}>
          Probar aviso
        </button>
      </div>
      {link && (
        <div className="ruby-muted-note">
          Abre este enlace y pulsa <b>Start</b> en el bot (vale una vez):{" "}
          <a className="ruby-link" href={link} target="_blank" rel="noreferrer">{link}</a>
        </div>
      )}
      {msg && <span style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}
