# Revisión de imágenes

Versión 1 · 19/12/2026 · va con la [`BIBLIA.md`](BIBLIA.md), versión 1.

Cada imagen generada se mira con esta lista. **Un solo «no» en la parte A obliga a repetirla.** En la parte B se admiten hasta dos «no» leves, que se anotan.

## A · Obligatorio (si falla, se repite)

1. **Sin texto.** Ni letras, ni números, ni rótulos, ni etiquetas que se lean, ni logos (tampoco el de Recepzia).
2. **Sin caras humanas** ni personas realistas. Como mucho, una mano o una espalda muy desenfocadas al fondo.
3. **Muñones, no manos.** El muñeco no tiene dedos ni ninguna mano deforme.
4. **La campana está bien:** cúpula dorada, pomo y base azul marino, sin badajo, en la cabeza.
5. **La cara es la de la marca:** dos puntos, dos guiones y una sonrisa fina. Sin nariz y sin colorete.
6. **El material es cerámica mate,** no plástico brillante ni 3D de videojuego.
7. **El personaje es el de su ficha:** pelo, esmalte, ropa, color de acento y objeto fijo (`BIBLIA.md`, apartado 6).
8. **Sin estética de «IA»:** ni robots, ni hologramas, ni brillos azules o morados.
9. **El encuadre sirve para su uso** (`BIBLIA.md`, apartado 5):
   - sector: lo importante cabe en el cuadrado central;
   - portada de escritorio: el tercio izquierdo queda libre;
   - portada de móvil: el tercio de arriba queda libre;
   - hoja de personaje: tres vistas a la misma escala.
10. **Sin defectos visibles:** objetos fundidos, patas de más, dos campanas, muebles imposibles.

## B · Coherencia (hasta dos fallos leves)

11. La luz es cálida, de ventana lateral, con sombras azul marino y brillos dorados.
12. Se cumple la regla de los tres tercios: crema, azul marino y el resto madera y latón. No hay ningún color fuerte ajeno a la paleta.
13. El local parece un negocio de barrio de España: baldosa, madera, azulejo crema y calle con balcones al fondo.
14. Aparece el móvil del mostrador, con burbujas de chat en blanco (no se exige en las hojas de personaje).
15. Puesta al lado de la semilla y de otras imágenes ya aprobadas, parece de la misma serie.
16. Los objetos del sector son los de su prompt (campo `objetos` de `sectores.ts`).
17. Se ve bien en pequeño: con 300 px de ancho, se reconoce el personaje y el sector.

## Cómo se registra

- Imagen aprobada: se sube a su carpeta con el nombre del prompt.
- Imagen rechazada: va a `descartes/` con el mismo nombre más `-vN`. No se borra.
- Cada imagen revisada se anota en la tabla de abajo.

| Archivo | Versión | Fecha | Modelo de Flow | Semilla (si la hay) | Resultado | Motivo |
|---|---|---|---|---|---|---|
| `00-semilla/semilla-estilo-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | Alberto la aprobó; leve: pendientes dorados (herencia de Ruby) |
| `01-personajes/hoja-recepzia-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | leve: naricilla en el perfil |
| `01-personajes/hoja-toni-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | cabeza más cuadrada, guiño, bigote, tijeras |
| `01-personajes/hoja-lola-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | riendo con la boca abierta, sin dientes |
| `01-personajes/hoja-alba-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | leve: bultito de nariz en el perfil |
| `01-personajes/hoja-lia-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | sin fallos |
| `01-personajes/hoja-iris-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | sin fallos |
| `01-personajes/hoja-nico-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | sin fallos |
| `01-personajes/hoja-chema-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | sin fallos |
| `01-personajes/hoja-vera-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | gatito de cerámica |
| `01-personajes/hoja-bimba-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | caniche de cerámica |
| `01-personajes/hoja-dani-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | leve: banda elástica naranja, ajena a la paleta |
| `01-personajes/hoja-pilar-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | sin fallos |
| `01-personajes/hoja-perla-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | leve: cuello azul perla y pinza difíciles de ver; revisar a tamaño completo |
| `01-personajes/hoja-sara-16x9.png` | v1 | 19/12/2026 | Nano Banana 2.1 | — | Aprobada (en Flow) | revisar a tamaño completo |
| `02-sectores/sector-barberia-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-peluqueria-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-estetica-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-unas-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-cejas-y-pestanas-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-tatuaje-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-taller-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-veterinaria-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-peluqueria-canina-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-fisioterapia-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-podologia-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-clinica-dental-4x3.png` | — | — | — | — | Pendiente | — |
| `02-sectores/sector-clinica-4x3.png` | — | — | — | — | Pendiente | — |
| `03-portada/portada-16x9.png` | — | — | — | — | Pendiente | — |
| `03-portada/portada-4x5.png` | — | — | — | — | Pendiente | — |


Nota: las hojas están generadas en Flow (proyecto «dic 19 - 10:28»), revisadas en pantalla a tamaño reducido y **sin descargar** todavía. Falta la revisión a tamaño completo y la descarga con permiso de Alberto.
