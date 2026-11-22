import "./ruby.css";
import "./ruby-extra.css";
import "./ruby-polish.css";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Hanken_Grotesk, Spline_Sans_Mono } from "next/font/google";

// Recepzia design system — Display: Bricolage Grotesque · Body: Hanken Grotesk · Mono: Spline Sans Mono
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-next", display: "swap" });
const body = Hanken_Grotesk({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-body-next", display: "swap" });
const mono = Spline_Sans_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono-next", display: "swap" });

export const metadata: Metadata = {
  title: "Ruby | Recepzia",
  description: "Recepcionista WhatsApp + CRM para barberías. Una recepcionista de Recepzia.",
};

export const viewport: Viewport = {
  themeColor: "#F4ECDC",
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
      className={`${display.variable} ${body.variable} ${mono.variable}`}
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
