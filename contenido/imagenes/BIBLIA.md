# Biblia visual de Recepzia

Versión 1 · 19/12/2026 · rama `imagenes-marca`

Esta biblia vale para todas las imágenes de Recepzia: la web, las redes, el folleto y el panel. Si una imagen no cumple esta biblia, no se publica.

Documentos que la acompañan:
- [`PROMPTS.md`](PROMPTS.md): los prompts listos para pegar en Flow.
- [`REVISION.md`](REVISION.md): la lista de comprobación y el registro de las imágenes.

---

## 1. La idea en una frase

**Muñecos de cerámica de Recepzia, fotografiados trabajando dentro de negocios de barrio de España.**

Es «fotografía de juguete»: una figurita de unos 20 cm, nítida y en primer plano, dentro de un local que parece real, con el fondo desenfocado. Así las tres piezas de la marca caben en una sola imagen:

| Pieza | Cómo aparece |
|---|---|
| La campana dorada | En la cabeza de cada muñeco. El logo de verdad (el SVG) **no se genera**: se pone encima en la web cuando haga falta. |
| Los negocios por sector | El fondo de la foto: el local, sus muebles y sus objetos. |
| Los personajes de Flow | El muñeco protagonista de cada imagen. |

Decisiones tomadas con Alberto el 19/12/2026:
- Estilo chibi minimalista, como Ruby (no el «niño de cerámica» de la primera tanda).
- Locales realistas generados en Flow, no fotos de banco de imágenes.
- **Ninguna cara humana.** Como mucho, una mano o una espalda desenfocadas al fondo. Se mantiene así la decisión del 18/12: «sin personas generadas».
- Elenco: la base Recepzia y 13 personajes, uno por sector, con los nombres y colores ya propuestos (aprobados).
- Alberto genera las imágenes a mano en Flow y las deja en una carpeta de su PC; Claude las revisa y las sube.

---

## 2. Paleta

Colores sacados de `docs/MARCA.md` (web recepzia.com). En los prompts van en hexadecimal.

| Papel | Nombre | Hex | Dónde se ve en la imagen |
|---|---|---|---|
| Sombras y uniformes | Azul marino | `#16324F` | Sombras profundas, chalecos, delantales, pomo y base de la campana |
| Lo más oscuro | Tinta | `#0F2233` | Rincones en sombra (nunca negro puro) |
| Brillos y metal | Oro (latón) | `#E3B23E` | Cúpula de la campana, botones, chapas, reflejos de la luz |
| Oro en sombra | Oro oscuro | `#C8922A` | El latón en la zona de sombra |
| Fondo y luz | Crema | `#F5EDDD` | Paredes, luz rebotada, fondo de las hojas de personaje |
| Superficies claras | Crema claro | `#FCF8F0` | Toallas, batas, papeles |

Nota: la tarea hablaba de un azul «`#0F1B2D`», pero ese color no existe en la marca. Se usan los valores de arriba.

Cada personaje añade **un solo acento de color propio** (su ficha, apartado 6). Ningún otro color fuerte en la imagen: ni verdes ni morados de «tecnología».

**Regla de los tres tercios:** en cada imagen, más o menos un tercio de crema y luz cálida, un tercio de azul marino en sombras y ropa, y el resto madera, latón y el acento del personaje.

---

## 3. Estilo, material y luz

### El muñeco (igual en todas las imágenes)
- Juguete de diseño minimalista, de unos 20 cm.
- Cerámica mate tipo arenisca, con un moteado fino.
- Un solo cuerpo en forma de cápsula: la cabeza grande se funde con el cuerpo, sin cuello.
- **La cabeza** tiene forma de bocadillo de cómic, como la de Ruby: ancha, suave y de contorno redondeado. Es la forma de Recepzia. Los demás personajes **varían esa forma un poco** para tener personalidad (más cuadrada, más redonda, más ancha…), pero siempre dentro de la familia del bocadillo y manteniendo el tamaño, la estética y el estilo. La variación de cada uno está en su ficha.
- Bracitos y piernas cortas en muñón, **sin dedos**. Así nunca hay manos deformes.
- Cara mínima: dos puntos negros ovalados por ojos, dos guiones por cejas y una sonrisa fina. Sin nariz y sin colorete.
- Pelo esculpido liso, en formas sencillas y redondeadas (el peinado de cada uno está en su ficha).
- En la cabeza, la campana de recepción pequeña: cúpula dorada, pomo azul marino y base azul marino.
- Ropa plana y sencilla, con pocos detalles. Siempre lleva algo azul marino y algo dorado (un botón o una chapa sin texto).

### Tonos del esmalte (diversidad)
Para que el elenco no sea todo igual, la cara y los muñones van esmaltados en uno de estos cuatro tonos. El resto del cuerpo lo tapa la ropa.

| Tono | Descripción para el prompt |
|---|---|
| Porcelana | `pale porcelain skin-tone glaze` |
| Arena | `warm sand beige skin-tone glaze` |
| Canela | `cinnamon tan skin-tone glaze` |
| Cacao | `deep cocoa brown skin-tone glaze` |

**POR CONFIRMAR con Alberto:** este reparto de tonos es nuevo (en los 14 prompts anteriores todos eran crema, como Ruby). Si no le gusta, se quita la línea del tono y todos vuelven a crema.

### La foto (imágenes de sector y portada)
- Objetivo de 50 mm, a f/2: el muñeco perfectamente nítido y el fondo suavemente desenfocado.
- Cámara a la altura del muñeco o un poco por encima. Nunca un picado fuerte.
- Luz cálida de media tarde que entra por una ventana lateral. Sombras suaves que tiran a azul marino y brillos dorados.
- Etalonaje cálido, algo desaturado, en azul marino y latón. Nada de neón ni de brillos azules de «IA».
- En el mostrador, un móvil pequeño boca arriba, con la pantalla encendida y burbujas de chat **en blanco, sin texto**. Es el guiño a WhatsApp y se repite en todas.

### La hoja de personaje (estudio)
- Fondo crema liso, `#F5EDDD`, con una sombra de contacto suave.
- Luz de estudio suave y uniforme, sin sombras duras.
- Proporción 16:9, con tres vistas una al lado de otra: de frente y de cuerpo entero, de perfil y de cuerpo entero, y un primer plano de la cabeza con la campana.

---

## 4. Entorno: negocios de barrio en España

Todos los locales son pequeños, vividos y ordenados, nada de cadena ni de lujo. Detalles que se repiten:
- Suelo de baldosa hidráulica o de terrazo.
- Madera clara, azulejo crema y algún mueble antiguo restaurado.
- Una planta (potos o sansevieria).
- Al fondo, el escaparate con la calle desenfocada: balcones de hierro y una persiana.
- **Ningún rótulo, cartel ni etiqueta que se pueda leer.** Los botes llevan etiquetas lisas.

El ambiente de cada sector está en su prompt (`PROMPTS.md`, apartado 3).

---

## 5. Encuadres y proporciones

| Uso | Archivo | Proporción | Encuadre |
|---|---|---|---|
| Semilla de estilo | `00-semilla/semilla-estilo-16x9.png` | 16:9 | Recepzia en su mostrador, en el centro |
| Hojas de personaje | `01-personajes/hoja-<nombre>-16x9.png` | 16:9 | Tres vistas sobre crema |
| Imagen de sector | `02-sectores/sector-<slug>-4x3.png` | 4:3 | El muñeco en el centro, a la altura de los ojos. **Zona segura**: el cuadrado central, para recortar a 1:1 en las tarjetas. Nada importante en el 12 % de cada borde. |
| Portada, escritorio | `03-portada/portada-16x9.png` | 16:9 | Muñeco en el tercio derecho y el tercio izquierdo tranquilo (pared y luz), para poner el titular encima |
| Portada, móvil | `03-portada/portada-4x5.png` | 4:5 | Se genera aparte (no es un recorte). El muñeco en la mitad de abajo y el tercio de arriba tranquilo, para el titular. |

Resolución: la más alta que dé Flow. La sesión de la web se encarga de convertir a WebP o AVIF y de los tamaños.

---

## 6. Fichas de personaje

Los rasgos fijos no cambian nunca. Si una imagen cambia uno, se repite. En todos se cumplen las reglas del apartado 3. El color de acento es el de `web-astro.md` (18/12/2026).

| Personaje | Sector (slug) | Edad aparente | Esmalte | Acento | Cabeza | Pelo | Ropa | Objeto fijo | Carácter y gesto |
|---|---|---|---|---|---|---|---|---|---|
| **Recepzia** (la base) | todos y la portada | unos 30 | Arena | Oro `#E3B23E` | Bocadillo estándar, como Ruby | Media melena castaño oscuro, ondulada | Chaleco azul marino sin mangas con botoncitos y vivos dorados, pañuelo crema al cuello, chapa dorada sin texto | Móvil pequeño encendido | Saluda con un muñón. La jefa de recepción. |
| **Toni** | `barberia` | unos 55 | Canela | Granate `#8C2F39` | Bocadillo con mandíbula más cuadrada | Tupé corto entrecano y bigotito rizado | Delantal granate sobre camisa azul marino | Tijeras doradas pequeñas | Guiña un ojo. Castizo y bromista, el barbero de toda la vida. |
| **Lola** | `peluqueria` | unos 35 | Porcelana | Ámbar `#D98E2B` | Bocadillo más ancho y redondo | Melena grande ondulada con mechas ámbar | Capa de peluquería azul marino con ribete ámbar | Secador pequeño, cogido como un micrófono | Se ríe. Creativa y charlatana. |
| **Alba** | `estetica` | unos 30 | Cacao | Coral `#E07A5F` | Bocadillo ovalado y suave | Moño alto con cinta coral | Túnica de spa crema claro con ribete coral | Tarro de crema, cogido con los dos muñones | Ojos cerrados y sonrisa tranquila. Serena. |
| **Lía** | `unas` | unos 25 | Arena | Amatista `#8E6BB0` | Bocadillo algo más estrecho | Pelo largo, liso y oscuro, con un mechón amatista | Bata crema con ribete amatista | Frasco de esmalte pequeño | Mira el frasco muy concentrada. Detallista. |
| **Iris** | `cejas-y-pestanas` | unos 30 | Porcelana | Rosa empolvado `#C98C9A` | Bocadillo estilizado, algo más alto | Coleta baja y pulida | Túnica azul marino con cuello rosa empolvado; tres pestañitas en cada ojo | Pinzas doradas y espejo redondo | Mira con atención. Precisa y observadora. |
| **Nico** | `tatuaje` | unos 35 | Canela | Azabache `#1C1C22` | Bocadillo cuadrado de esquinas redondeadas | Rapado por los lados y pelo largo arriba | Camiseta azabache con un dibujo dorado de línea en un brazo, delantal azul marino | Máquina de tatuar pequeña | Media sonrisa. Tranquilo, de pocas palabras. |
| **Chema** | `taller` | unos 50 | Arena | Cobre `#B5652B` | Bocadillo ancho y bajo, mejillas llenas | Sienes canosas, gorra azul marino del revés debajo de la campana | Mono azul marino con botones de cobre y una mancha de grasa en la mejilla | Llave inglesa al hombro | Pulgar arriba con el muñón. Manitas. |
| **Vera** | `veterinaria` | unos 40 | Cacao | Verde salvia `#7FA38A` | Bocadillo redondo y suave | Moño suelto | Pijama sanitario verde salvia, estetoscopio | Gatito de cerámica en brazos | Abraza al gatito. Cariñosa y paciente. |
| **Bimba** | `peluqueria-canina` | unos 22 | Porcelana | Turquesa `#3FA7A3` | Bocadillo muy redondo, casi circular | Dos coletas rizadas | Delantal turquesa con burbujitas de espuma | Cepillo de perro; caniche de cerámica a sus pies | Da un saltito. Alegre, puro nervio. |
| **Dani** (chico) | `fisioterapia` | unos 30 | Cacao | Jade `#3C8D6E` | Bocadillo cuadrado atlético, mandíbula marcada | Pelo corto y rizado | Polo jade, pantalón de chándal azul marino, banda elástica al cuello | Pelota de masaje con pinchos | En movimiento. Enérgico y deportista. |
| **Pilar** | `podologia` | unos 60 | Arena | Terracota `#C4693D` | Bocadillo ancho y firme | Pelo corto canoso, peinado de lado; gafas de leer colgadas de una cadenita dorada | Bata blanca con ribete terracota, zuecos cómodos | Plantilla de cerámica con forma de huella | Sonrisa firme. Práctica y de fiar. |
| **Perla** | `clinica-dental` | unos 30 | Canela | Azul perla `#9EC3DD` | Bocadillo ancho con sonrisa grande | Coleta alta con una pinza de perla | Bata blanca con cuello azul perla | Diente de cerámica grande, como un trofeo | Sonríe mucho. Pulcra. |
| **Sara** | `clinica` | unos 45 | Porcelana | Celeste `#5B8DB8` | Bocadillo ovalado y sereno | Pelo corto y arreglado, gafas redondas doradas | Bata blanca sobre camisa celeste | Carpeta con sujetapapeles | Calmada y organizada. |

Regla de la cabeza: partir siempre del bocadillo de Ruby y variarlo solo lo que dice la columna «Cabeza». Ni más grande ni más pequeño, ni otro estilo.

Reparto del esmalte: 4 de porcelana, 4 de arena, 3 de canela y 3 de cacao. Edades de 22 a 60 años. Entre los 13 de oficio, 9 mujeres y 4 hombres (Toni, Nico, Chema y Dani), más Recepzia.

Los animales (el gatito de Vera y el caniche de Bimba) también son de cerámica: nunca animales realistas.

---

## 7. Qué evitar (va en cada prompt como «negativo»)

- Texto, letras, números, logos, marcas o rótulos legibles. **El logo de Recepzia tampoco**: se pone después, en la web.
- Caras humanas, personas realistas o cuerpos humanos completos.
- Dedos, manos humanas y manos deformes en los muñecos: solo muñones.
- Pendientes y joyas (Ruby los lleva, pero Recepzia y el resto no). Salvo las gafas de Sara y de Pilar y los botones dorados.
- Nariz, colorete, pestañas grandes de anime (salvo las tres de Iris) o boca abierta enseñando dientes.
- Brillo de plástico, vinilo o 3D de videojuego. Siempre cerámica mate.
- Robots, hologramas, circuitos, brillos azules o morados, degradados de «IA».
- Locales de lujo, de cadena o de estilo americano.
- Animales realistas.
- Una campana distinta: plateada, con badajo o sin la base azul marino.

---

## 8. Método para encadenar la coherencia en Flow

Adaptación a Flow de la cadena semilla → estilo → serie (la lógica de `--sref` y `--cref` de Midjourney). En Flow no se escribe ningún código: la coherencia se consigue **añadiendo siempre las mismas imágenes a la petición**.

### Las tres capas
1. **Semilla de estilo** (una sola imagen aprobada): fija la luz, el material, el etalonaje y el tipo de local. Equivale al `--sref`.
2. **Hojas de personaje** (una por personaje, aprobadas): fijan la cara, el pelo, la ropa y el objeto. Equivalen al `--cref`.
3. **Serie**: cada imagen nueva = prefijo común + escena, con la semilla y la hoja del personaje como referencias.

### Pasos
1. **Referencia de partida.** Sube `ruby.png` a Flow (está en `docs/marca/panel/ceramica/ruby.png`). Solo sirve para la semilla y la hoja de Recepzia.
2. **Semilla.** Pega el prompt 0 con `ruby.png` como referencia. Pide 4 variantes, elige una y pásala por `REVISION.md`. Si falla, repite. Hasta que no haya semilla aprobada, no se sigue.
3. **Hoja de Recepzia.** Prompt 1.0, con la semilla y `ruby.png` como referencias.
4. **Las 13 hojas.** Cada una con la semilla y uby.png como referencias (no con la hoja de Recepzia: así la cabeza parte siempre del bocadillo de Ruby y cada personaje solo la varía lo que dice su ficha). Una hoja por petición. Así se hicieron el 19/12/2026.
5. **Sectores.** Cada uno con la semilla y la hoja de su personaje (ya generadas en el proyecto de Flow «dic 19 - 10:28»). Máximo 3 referencias por petición.
6. **Portada.** Con la semilla y la hoja de Recepzia.
7. **Nunca uses como referencia una imagen sin aprobar.** Un error en la referencia se copia en toda la serie.

### Lo que se mantiene fijo
- **El prefijo de estilo** (`PROMPTS.md`, apartado A): se pega igual, palabra por palabra, en todos los prompts. No se edita a mano; si cambia, cambia la versión de esta biblia.
- **El negativo** (apartado B de `PROMPTS.md`): igual en todos.
- **El modelo**: el mismo en toda la serie. Serie del 19/12/2026: **Nano Banana 2.1** (el cupo de Nano Banana 3 estaba agotado; se cambió antes de generar la semilla). Si Flow cambia de modelo a mitad, se anota en `REVISION.md` y se rehace la semilla.
- **La semilla numérica: POR CONFIRMAR.** No se ha comprobado si Flow con Nano Banana deja ver o fijar una semilla. Si aparece un campo «seed», usa siempre el mismo número (propuesta: `1906`) y anótalo en `REVISION.md`. Si no aparece, la coherencia depende solo de las referencias y del prefijo.

### Si una imagen se desvía
- Si cambia el personaje: vuelve a añadir su hoja y añade al final del prompt `Keep the character exactly as in the character sheet reference.`
- Si cambia el estilo o la luz: añade la semilla otra vez y escribe `Match the lighting, glaze and colour grade of the style reference exactly.`
- Si sale texto: repite. No se borra con un editor, porque deja marcas.
- Edición dentro de Flow («cambia solo X»): se permite para detalles pequeños (el color de un botón, un objeto). Para cambiar la cara, el pelo o la luz, se genera de nuevo.

### Límites conocidos de Flow
- Tiene un cupo diario de generaciones (se agotó el 18/12 tras pocas imágenes). Orden de prioridad si falta cupo: semilla → hoja de Recepzia → portada → los sectores con más tráfico (barbería, peluquería, estética, dental) → el resto.
- El reCAPTCHA bloquea a Claude: las imágenes las genera Alberto.
- **POR CONFIRMAR:** el número máximo de imágenes de referencia por petición. Se proponen 3 como máximo.

---

## 9. Carpeta de entrega

En el repositorio, `contenido/imagenes/` (las imágenes **no** van a git: ver `.gitignore`):

```
contenido/imagenes/
  BIBLIA.md  PROMPTS.md  REVISION.md
  referencias/      ruby.png y otras referencias de partida
  00-semilla/       semilla-estilo-16x9.png
  01-personajes/    hoja-recepzia-16x9.png, hoja-toni-16x9.png, …
  02-sectores/      sector-barberia-4x3.png, …
  03-portada/       portada-16x9.png, portada-4x5.png
  descartes/        lo que no pasa la revisión (no se borra)
```

**En el PC de Alberto** se usa la misma estructura de subcarpetas. Alberto guarda cada imagen con el nombre exacto del prompt; si repite una, le añade `-v2`, `-v3`… Claude las mira, las apunta en `REVISION.md` y sube al servidor las que pasan.
