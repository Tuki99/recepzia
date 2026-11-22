import type { MetadataRoute } from "next";

// PWA: instala Recepzia en la pantalla de inicio con icono y pantalla completa.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Recepzia — recepcionista IA",
    short_name: "Recepzia",
    description: "Tu recepcionista IA: agenda, clientes y WhatsApp en un solo panel.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F5EDDD",
    theme_color: "#16324F",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
