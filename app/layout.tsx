import "./ruby.css";
import "./ruby-extra.css";
import "./ruby-polish.css";
import "./ruby-v4.css";
import type { Metadata, Viewport } from "next";
// Recepzia v4 — Títulos: Fraunces · Interfaz: Manrope. Las fuentes van DENTRO del
// proyecto (paquetes @fontsource): construir la imagen ya no depende de Google Fonts.
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/manrope/index.css";

export const metadata: Metadata = {
  title: "Recepzia",
  description: "Recepcionista WhatsApp + CRM para negocios con cita. Una recepcionista de Recepzia.",
};

export const viewport: Viewport = {
  themeColor: "#F3EADA",
  width: "device-width",
  initialScale: 1,
};

// Boutique-hotel light por defecto. El atributo se mantiene por compatibilidad con el toggle.
const THEME_INIT = `
  try {
    var t = localStorage.getItem('ruby-theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      data-theme="light"
      style={{ ["--ruby" as string]: "#16324F", ["--gold" as string]: "#E3B23E" } as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
