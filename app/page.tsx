import { redirect } from "next/navigation";

// La portada no pinta nada propio: lleva al panel, que tiene su marco (menú
// lateral, barra superior y pestañas del móvil) y su control de sesión.
// Antes reexportaba la página de Hoy y se veía sin menú en la primera carga.
export default function Home() {
  redirect("/dashboard");
}
