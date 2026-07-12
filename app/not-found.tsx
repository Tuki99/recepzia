import Link from "next/link";
import { Icon, RubyMark } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="ruby-auth">
      <div className="ruby-auth-card" style={{ textAlign: "center" }}>
        <div className="ruby-auth-brand">
          <div className="ruby-auth-mark"><RubyMark size={36} /></div>
        </div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 72, color: "var(--ruby)", lineHeight: 1 }}>404</div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 26, margin: "10px 0 6px", color: "var(--fg-0)" }}>Aquí no hay nada que cortar</h1>
        <p style={{ color: "var(--fg-2)", fontSize: 14, marginBottom: 24 }}>La página que buscas no existe o se movió de silla.</p>
        <Link href="/dashboard" className="ruby-btn ruby-btn-primary" style={{ width: "100%", justifyContent: "center" }}>
          <Icon name="home" size={16} /> Volver al panel
        </Link>
      </div>
    </main>
  );
}
