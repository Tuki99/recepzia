# Marca Recepzia (y Ruby)

Documento sacado de lo que ya existe el 17/12/2026: la web pública https://recepzia.com y el código del servidor (`/srv/tenants/recepzia` y `/srv/tenants/ruby`), leídos en modo solo lectura. No se ha inventado nada: lo que no se ha podido comprobar va marcado **POR CONFIRMAR**.

Los recursos copiados están en la carpeta [`marca/`](marca/):
- `marca/web/`: logos e iconos de la web (`/srv/tenants/recepzia/assets/brand/`).
- `marca/panel/`: iconos del panel Ruby (`app/icon.svg`, `app/apple-icon.png`, `public/icon-192.png`, `public/icon-512.png`).
- `marca/panel/ceramica/`: ilustraciones de cerámica del panel (`public/recepzia/`).

---

## 1. Logo

### Concepto
El símbolo es una **campana de recepción** (la de mostrador de hotel): un pomo y un cuello en azul marino, una cúpula en dorado (latón) y una base en forma de píldora hueca en azul marino. Así lo describe el propio archivo: `<title>Recepzia — campana de recepción</title>` (`logo-bell.svg`). En el CSS del panel, cada color se asocia a una parte: azul marino («the wordmark»), latón («the bell») y crema («the lobby walls») (`app/ruby.css`, bloque «RECEPZIA design system»).

El logotipo es la palabra **«Recepzia»** en azul marino, seguida de un **punto final dorado** («Recepzia.»), como se ve en `og.png`. Las letras están convertidas a trazados en el SVG. La tipografía original del logotipo es **POR CONFIRMAR** (por la forma parece una grotesca gruesa, pero no hay ningún archivo que lo diga).

### Archivos

| Archivo (en `marca/`) | Origen en el servidor | Qué es | Colores | Dónde se usa |
|---|---|---|---|---|
| `web/lockup.svg` | `recepzia/assets/brand/lockup.svg` | Campana + logotipo en horizontal (viewBox 5411×967) | `#16324F`, `#E3B23E` | **No se ha encontrado en ningún HTML** de la web. Pensado para fondos claros. |
| `web/wordmark.svg` | `recepzia/assets/brand/wordmark.svg` | Solo el logotipo «Recepzia.» | Letras `#16324F`, punto `#E3B23E` | Cabecera de las 14 páginas de la web (fondo crema). |
| `web/wordmark-crema.svg` | `recepzia/assets/brand/wordmark-crema.svg` | Logotipo en versión clara | Letras `#F5EDDD`, punto `#E3B23E` | Pie de las 14 páginas de la web (fondo azul marino). |
| `web/logo-bell.svg` | `recepzia/assets/brand/logo-bell.svg` | Solo la campana, sin fondo (viewBox 240×210) | `#16324F`, `#E3B23E` | No se ha encontrado en ningún HTML. Sirve como símbolo suelto. |
| `web/favicon.svg` | `recepzia/favicon.svg` y `recepzia/assets/brand/favicon.svg` (idénticos) | Campana crema y dorada sobre un cuadrado azul marino redondeado (rx 14 de 64) | `#16324F`, `#F5EDDD`, `#E3B23E` | Favicon de la web (`/favicon.svg`). |
| `web/favicon-32.png`, `web/favicon-180.png`, `web/favicon-512.png` | `recepzia/assets/brand/` | El favicon en PNG | Igual que el anterior | 32: favicon; 180: icono de Apple en la web; 512: no se ha encontrado su uso. |
| `web/og.png` | `recepzia/assets/brand/og.png` | Imagen para compartir en redes (1200×630): campana + «Recepzia.», el lema «Recepcionista con IA para negocios de citas.», la píldora «Sin permanencia», los iconos de sector (tijeras, diente, piedras, llave inglesa, plato) y «recepzia.com» | Crema, azul marino y dorado | Etiqueta Open Graph de la web (**POR CONFIRMAR** en qué páginas: no se ha revisado la etiqueta `og:image`). |
| `panel/icon.svg` | `ruby/app/icon.svg` | Campana azul marino y dorada sobre un cuadrado **crema** redondeado (`#FCF8F0`, rx 44 de 200) | `#FCF8F0`, `#16324F`, `#E3B23E` | Favicon del panel (convención de Next.js `app/icon.svg`). |
| `panel/apple-icon.png` | `ruby/app/apple-icon.png` | Igual, en PNG | — | Icono de Apple del panel. |
| `panel/icon-192.png`, `panel/icon-512.png` | `ruby/public/` | Igual, en PNG (el de 512 también como `maskable`) | — | Iconos de la app instalable (PWA) del panel (`app/manifest.ts`). |
| `panel/ceramica/bell-mark.svg` | `ruby/public/recepzia/bell-mark.svg` | Campana sin fondo con otros colores | `#15375A`, `#C9A24B` (fuera de la paleta) | No se ha encontrado su uso en el código. |
| — (componente) | `ruby/components/ui.tsx` → `RubyMark` | La campana en línea, con colores de variable (`--gold` y `--fg-1`) | Según el tema | Marca dentro del panel. |

### Dibujos de la campana: hay dos
- **Web** (`logo-bell.svg`, `favicon.svg`, `lockup.svg`): la cúpula es un arco abierto con extremos redondeados (`A62 62`) y la base es una píldora de 136×34.
- **Panel** (`icon.svg`, `bell-mark.svg`, `RubyMark`): la cúpula es una forma cerrada con curvas (`C…Z`) y la base es una píldora de 140×30.

Se parecen a simple vista, pero no son el mismo dibujo (ver el apartado 6).

### Usos (según lo que se hace hoy)
- Sobre fondo claro (crema): `wordmark.svg` o `lockup.svg`.
- Sobre fondo azul marino: `wordmark-crema.svg`.
- Icono pequeño o de app: `favicon.svg` (web) o `icon.svg` (panel).
- No hay un documento de normas de uso (zona de respeto, tamaño mínimo, usos prohibidos): **POR CONFIRMAR / por definir**.

---

## 2. Colores

### Web recepzia.com
Variables en `:root` de `/srv/tenants/recepzia/_astro/barberia.B8MVf5ZC.css` (es la hoja global; la otra, `index.DtYyesHG.css`, solo tiene estilos de componentes que usan estas mismas variables).

| Variable | Hex | Uso |
|---|---|---|
| `--navy` | `#16324F` | Color de marca: logotipo, botón principal, `--text-strong`, `--focus`, color del tema del navegador (`theme-color`) |
| `--tinta` | `#0F2233` | Texto normal (`--text`) |
| `--navy-mid` | `#2C5378` | Enlaces (`--text-link`) y antetítulos (`.eyebrow`) |
| `--oro` | `#E3B23E` | Acento (`--accent`): cúpula de la campana, botón dorado, raya del antetítulo, borde al pasar el ratón por una tarjeta |
| `--oro-deep` | `#C8922A` | Dorado oscuro (**POR CONFIRMAR** dónde se usa) |
| `--crema` | `#F5EDDD` | Fondo de página (`--bg`) |
| `--crema-hi` | `#FCF8F0` | Superficies y tarjetas (`--surface`), texto sobre azul marino |
| `--crema-2` | `#ECE1CB` | Superficie secundaria (`--surface-2`) y fondo de `.chip-ico` |
| `--humo` | `#5A6674` | Texto apagado (`--text-muted`) |
| `--lino` | `#D9D2C4` | Bordes (`--border`) |
| `--blanco` | `#ffffff` | Blanco |

Colores sueltos (sin variable) encontrados en el CSS: `#1d4266` (botón principal al pasar el ratón), `#eabf55` (botón dorado al pasar el ratón), `#e0efe4` / `#245038` (píldora de estado «ok»).

### Panel Ruby (ruby.recepzia.com)
Las cuatro hojas se cargan en este orden (`app/layout.tsx`): `ruby.css` → `ruby-extra.css` → `ruby-polish.css` → `ruby-v4.css`. **La última manda.** `ruby-v4.css` se presenta así: «Recepzia v4 — rediseño (nov-2026). Misma paleta (papel, tinta, latón) con más beige».

**Valores vigentes (los de `ruby-v4.css`, que se imponen):**

| Variable | Hex | Uso |
|---|---|---|
| `--paper-0` / `--bg-1` | `#FBF6EC` | Tarjetas y barra lateral |
| `--paper-1` / `--bg-0` | `#F3EADA` | Fondo de página (también es el `themeColor` de `layout.tsx`) |
| `--bg-2` | `#F1E6D0` | Superficie elevada o al pasar el ratón |
| `--paper-2` / `--bg-3` | `#E9DCC2` | Al pasar el ratón (más fuerte) |
| `--paper-3` / `--border` | `#DCCBA8` | Bordes |
| `--paper-4` / `--border-strong` | `#CDB993` | Bordes marcados |
| `--fg-0` | `#0F2233` | Texto principal |
| `--fg-1` | `#1E3A57` | Texto secundario |
| `--fg-2` | `#4E6075` | Texto apagado |
| `--fg-3` | `#67778A` | Texto tenue |
| `--status-open` / `--success` | `#22663F` (suave `#E2EFE5`) | Estado correcto o abierto |
| `--status-warn` / `--warning` | `#8A5A00` (suave `#F8EBCF`) | Aviso |
| `--status-danger` / `--danger` | `#A12C22` (suave `#F6DFDB`) | Error o peligro |
| `--status-info` | `#16324F` (suave `#DFE8F1`) | Información |
| `--gold-text` | `#8C6B22` | Texto dorado legible sobre crema |

**Escalas de `ruby.css` que siguen vigentes** (v4 no las cambia):

| Escala | Valores |
|---|---|
| Tinta (azul marino) | `--ink-900 #0F2233`, `--ink-800 #16324F`, `--ink-700 #1E436A`, `--ink-600 #2C5378`, `--ink-500 #4A6B8E`, `--ink-400 #6B7A88`, `--ink-300 #9DB1C6` |
| Latón (dorado) | `--brass-700 #8C6B22`, `--brass-600 #C8922A`, `--brass-500 #E3B23E`, `--brass-400 #D9B968`, `--brass-300 #E7CF94`, `--brass-200 #F1E2BE` |
| Acción (botón principal) | `--action #16324F`, `--action-hover #0F2233`, `--action-press #0A1826`, `--action-soft #DCE5EE`, `--action-on #FCF8F0` |
| Acento de sector «guild» (barbería) | `--guild-ruby #2C547E` / `#C6D4E2` |
| Alias antiguos | `--ruby` = `--action` (azul marino; el comentario dice «el acento "ruby" ES la marca navy»), `--gold` = `--brass-500` |

En `ruby.css` también quedan un tema oscuro y uno claro en `oklch` (rubí y champán), pero el bloque `:root[data-theme]` los anula «con cualquier valor del toggle», según el propio comentario. Es código muerto (**POR CONFIRMAR** visualmente que no hay modo oscuro).

### En común
Los dos comparten el núcleo: azul marino `#16324F`, tinta `#0F2233`, dorado `#E3B23E` / `#C8922A` y azul medio `#2C5378`. Lo que cambia son los cremas (ver el apartado 6).

---

## 3. Tipografías

| Dónde | Títulos | Texto | Cómo se cargan |
|---|---|---|---|
| Web recepzia.com | **Bricolage Grotesque**, variable, pesos 200–800 (`--font-display`) | **Hanken Grotesk**, variable, pesos 100–900 (`--font-body`) | Alojadas en el propio servidor: `/fonts/bricolage-grotesque-var.woff2` y `/fonts/hanken-grotesk-var.woff2`, con `preload` y `font-display: swap`. Respaldo: `system-ui, -apple-system, "Segoe UI", sans-serif`. |
| Panel Ruby (vigente) | **Fraunces Variable** (eje `opsz`), para títulos, nombres y cifras grandes | **Manrope Variable**, para la interfaz y las cifras (`--font-num`) | Paquetes npm `@fontsource-variable/fraunces` y `@fontsource-variable/manrope` (^5.3.0), importados en `app/layout.tsx`. No dependen de Google Fonts. Respaldo: `'Fraunces', Georgia, serif` / `'Manrope', system-ui`. |
| Panel Ruby (heredado, anulado) | Instrument Serif | Plus Jakarta Sans | Solo declarados en `ruby.css`; v4 los sustituye. No se ha encontrado que se carguen. |
| Folleto (`ruby/docs/folleto.html`) | Fraunces 600 y 700 | Manrope 500–800 | **Desde Google Fonts** (`fonts.googleapis.com`). |

Escalas de tamaño:
- Web: tamaños fluidos con `clamp()`: `--fs-display` 2,5–3,6 rem, `--fs-h1` 2,1–3 rem, `--fs-h2` 1,6–2,25 rem, `--fs-body` 1,0625 rem, `--fs-cap` 0,82 rem. Interlineado del texto: 1,6.
- Panel (v4): tamaños fijos en px: `--fs-xs` 12, `sm` 13, `md` 14, `base` 15, `lg` 17, `xl` 21, `2xl` 26, `3xl` 32. Los campos de formulario van a 16 px (para que el móvil no haga zoom).

---

## 4. Tono y voz

**Persona:** de tú al dueño del negocio. Frases cortas, a menudo con punto final como golpe de efecto (el punto aparece en dorado en los títulos de la web, igual que en el logotipo). La metáfora de fondo es la **recepción** de un hotel o un mostrador: «abrir recepción», «pasa», «te están esperando».

**Rasgos con ejemplos reales:**

- **Cercano y directo, de tú.**
  - Web (inicio): «Pasa. Te están esperando.»
  - Web (contacto): «¿Quién atiende cuando tú no puedes?»
- **Metáfora de recepción.**
  - Botones: «Abrir recepción», «Abre tu recepción».
  - Pie: «La cara amable de tu negocio; la maquinaria, invisible.»
  - Horario: «Tu recepción 24/7 · Nosotros L-V 9:00-19:00».
- **Habla del beneficio, no de la técnica.**
  - «Recupera los huecos que se caen.»
  - «El hueco se cubre. Tú sigues trabajando.»
  - Barbería: «Contesta mientras cortas».
- **Honesto con lo que aún no existe.**
  - FAQ, sobre el teléfono: «Todavía no.»
  - Dental y fisio: «muy pronto», «Quiero que me aviséis».
- **Ejemplos señalados como ejemplos.**
  - Los chats y el panel de muestra llevan la etiqueta «Conversación de ejemplo», «Ejemplo · simulación» o «datos de ejemplo».
- **Se adapta al vocabulario de cada sector.**
  - Fisioterapia: «Menos huecos. Más camillas ocupadas.»
  - Dental: «revisiones y limpiezas».
  - En el panel, `lib/vertical.ts` cambia «Barbero», «Estilista», «Esteticista» u «Odontólogo/a» según el sector.
- **Voz del asistente con el cliente final** (mostrada en la web, «Conversación de ejemplo»):
  - «Hola, Jorge. Hoy a las 18:30 con Marco queda libre. ¿Te la reservo?»
  - «Hecho: hoy, 18:30 con Marco. Te esperamos.»
  - Breve, con nombre propio, una pregunta cada vez. El tono real que se configura para cada negocio («Configuramos tu tono…») es **POR CONFIRMAR**: no se ha leído el prompt del asistente.
- **Panel: sobrio y útil, sin culpar.**
  - Estados vacíos: «Aún sin citas», «Nadie esperando ahora mismo», «Nada por aquí con estos filtros», «Sin ingresos este mes todavía».
  - Cabeceras: antetítulo + título + subtítulo, por ejemplo «Ajustes · Configura tu negocio y cómo trabaja Ruby» o «Actividad · Todo lo que pasa en tu barbería, con o sin Ruby».

**Cosas que se repiten:**
- «Sin permanencia».
- «24/7» y «también en festivos».
- «demo de 20 minutos, con tu agenda real delante».
- «lista de espera por afinidad».

---

## 5. Componentes

### Web (`/srv/tenants/recepzia/_astro/barberia.B8MVf5ZC.css`)

| Componente | Clase | Cómo es |
|---|---|---|
| Botón base | `.btn` | Hanken 600, 14×22 px de relleno, radio `--r-btn` (10 px), borde de 1,5 px; baja 1 px al pulsarlo |
| Botón principal | `.btn-primary` | Fondo azul marino, texto `#FCF8F0`; al pasar el ratón, `#1d4266` |
| Botón dorado | `.btn-gold` | Fondo `--oro`, texto tinta; al pasar el ratón, `#eabf55` |
| Botón contorno | `.btn-ghost` | Transparente, borde y texto azul marino |
| Tarjeta | `.card` | Fondo `--surface`, borde `--lino`, radio 14 px, sombra suave; al pasar el ratón sube 3 px y el borde se vuelve dorado |
| Antetítulo | `.eyebrow` | Mayúsculas, 0,82 rem, espaciado 0,14 em, `--navy-mid`, con una rayita dorada de 22×2 px delante |
| Icono en caja | `.chip-ico` (`.sm`, `.on-navy`) | Cuadrado de 56 px (46 px en `.sm`), radio 16 px, fondo `--crema-2`; versión translúcida sobre azul marino |
| Píldoras de estado | `.pill-state` + `.pill-ok` / `.pill-warn` / `.pill-dead` | Mayúsculas, 0,72 rem; la «ok» es verde `#e0efe4` / `#245038` (las otras dos, **POR CONFIRMAR**) |
| Etiqueta | `.tag` | **POR CONFIRMAR** |
| Otros | `.rule-gold`, `.arc-motif`, `.num-ring`, `.sticky-cta`, `.link-underline`, `.skip-link` | Filete dorado, motivo de arcos (como los de `og.png`), números en círculo de los pasos, botón fijo en el móvil, enlace subrayado y enlace de accesibilidad |
| Maquetas | `.phone` (`index.DtYyesHG.css` e inline), `.browser` / `.app` | Móvil con un chat de WhatsApp y navegador con el panel, hechos en HTML y CSS (no son capturas) |
| Iconos | SVG en línea en el HTML | Iconos de línea (tijeras, diente, etc.) dentro de `.chip-ico`. Hoja de iconos de la web: **POR CONFIRMAR** |

### Panel Ruby (`ruby/components/ui.tsx` y `app/*.css`)

| Componente | Archivo / clase | Cómo es (valores vigentes) |
|---|---|---|
| Botón | `Button` en `ui.tsx` → `.ruby-btn .ruby-btn-{primary,secondary,ghost,danger,gold}` (+ `.ruby-btn-sm`, `.ruby-btn-lg`, `.ruby-btn-spinner`) | v4: alto mínimo de 44 px, radio 12 px, peso 700. El principal es azul marino `--ink-800` con texto `#FBF6EC`. `ruby.css` define botones «clay» en píldora con sombra (`--shadow-clay`), y v4 los recorta. |
| Botón de icono | `.ruby-icon-btn` (+ `-dot`) | Botón cuadrado con icono; el punto indica aviso |
| Tarjeta | `.ruby-card` (+ `-head`, `-title`, `-sub`, `-gold`) | Fondo `--bg-1`, borde `--border`, radio `--radius-lg` (18 px en v4), `--shadow-card` |
| Insignia | `Badge` → `.ruby-badge` (+ `-success`, `-warning`, `-danger`, `-gold`, `-muted`, `-sm`) | En píldora (999 px), peso 700 |
| Píldora / chip | `.ruby-pill` (+ `-count`, `-avatar`), `.ruby-chip-stat` | Filtros y contadores |
| Cifra destacada | `StatTile`, `Sparkline`, `HBar`, `Money` | Tarjetas de métricas, minigráficos e importes (`Money` recibe céntimos) |
| Cabecera de página | `PageHead` (`eyebrow`, `title`, `sub`) | Antetítulo + título en Fraunces + subtítulo |
| Estado vacío | `EmptyState` | Ilustración de cerámica que flota (`.ruby-empty-img`: sombra y animación `rubyFloat` de 5 s, desactivada con `prefers-reduced-motion`). Por defecto usa `/recepzia/barber-chair.png`; si no hay imagen, un icono en un nicho. Título en `--font-display`. |
| Esqueletos de carga | `Skeleton`, `PageSkeleton` (`list`, `cards`, `grid`, `chat`) | Para los `loading.tsx` |
| Avatar | `Avatar` | Iniciales del cliente o profesional |
| Separador | `WaveDivider` → `.ruby-wave` | Línea ondulada dorada, fina |
| Marca | `RubyMark` | La campana con variables de color |
| Iconos | `Icon` en `ui.tsx` (objeto `ICONS`) | **Juego propio** en SVG: viewBox de 24, trazo de 1,5, extremos redondeados, `currentColor`. Algunos: `scissors`, `razor`, `columns`, `list`, `mapPin`, `tag`, `external`, `globe`, `shield`, `sparkle`. No usa ninguna librería (no se ha encontrado `lucide-react` ni otras). |
| Otros (`components/ui/`) | `Drawer`, `DropdownMenu`, `Tooltip`, `RichEditor`, `feedback.tsx`, `useFocusTrap` | Paneles laterales, menús, ayudas emergentes, editor y avisos |

### Ilustraciones de cerámica («iconos cerámicos»)
Están en `ruby/public/recepzia/` y copiadas en `marca/panel/ceramica/`. Son renders en 3D con aspecto de cerámica o arcilla mate, con detalles en dorado y fondo transparente.

- **Objetos de barbería:** `barber-chair.png`, `barber-chair-kid.png`, `barber-pole.png`, `beard-brush.png`, `bell-towel.png`, `clipper.png`, `neck-brush.png`, `open-sign.png`, `pomade.png`, `razor.png`, `scissors.png`, `scissors-razor.png`, `shaving-brush.png`.
- **Bustos genéricos de cliente:** `client-2.png`, `-3`, `-4`, `-6`, `-7`. Son figuras ilustradas, no personas reales.
- **Mascota «Ruby»:** `ruby.png`. Es una figurita con una campana de recepción en la cabeza, delantal granate de barbera con tijeras, peine y un poste de barbería en el bolsillo, y aros dorados.

En el código solo se ha encontrado `barber-chair.png` (estado vacío por defecto). Las demás, incluida la mascota, **no tienen uso localizado** (podrían pasarse como `image=` a `EmptyState` desde datos: **POR CONFIRMAR**).

---

## 6. Incoherencias entre la web y el panel

1. **Tipografías distintas.**
   - La web usa Bricolage Grotesque + Hanken Grotesk (dos grotescas).
   - El panel usa Fraunces (serif) + Manrope.
   - `ruby.css` todavía declara Instrument Serif + Plus Jakarta Sans.
   - El folleto carga Fraunces y Manrope desde Google Fonts, mientras que el panel y la web las alojan en su propio servidor.
2. **Cremas distintos.**
   - Web: `#F5EDDD` / `#FCF8F0` / `#ECE1CB` / borde `#D9D2C4`.
   - Panel v4: `#F3EADA` / `#FBF6EC` / `#E9DCC2` / borde `#DCCBA8` («con más beige»).
   - `ruby.css` tenía los mismos que la web, pero v4 los sustituye.
3. **Color del tema del navegador.**
   - Web: `#16324F`.
   - Manifest del panel: `theme_color #16324F` y `background_color #F5EDDD`.
   - `viewport.themeColor` del panel (`layout.tsx`): `#F3EADA`.
4. **Dos dibujos de campana y dos favicons.**
   - Web: cúpula en arco abierto y campana crema sobre un cuadrado azul marino.
   - Panel: cúpula cerrada y campana azul marino sobre un cuadrado crema.
   - `bell-mark.svg` usa colores fuera de la paleta (`#15375A`, `#C9A24B`) y una etiqueta en inglés («Recepzia bell mark»).
5. **Botones.**
   - Web: radio 10 px, peso 600, relleno de 14×22 px.
   - Panel: radio 12 px, peso 700, alto mínimo de 44 px.
   - `ruby.css` define además botones en píldora con sombra «clay» que v4 anula a medias.
6. **El color de peligro.**
   - En `ruby.css`, `--status-danger` es azul (`#2C547E`) y `--danger` también es azul.
   - v4 lo corrige a rojo `#A12C22`.
   - La web no tiene rojo definido.
7. **Dorado para texto.**
   - El panel usa `--gold-text #8C6B22` (más legible sobre crema).
   - La web tiene `--oro-deep #C8922A`.
   - Hay que decidir cuál es el dorado para texto.
8. **El nombre «Ruby».** Se usa para cuatro cosas:
   - el panel («Ruby | Recepzia», barra lateral «Ruby»);
   - la versión para barberías;
   - los planes («Ruby 49 €/mes», «Ruby Pro 79 €/mes») en todas las páginas de sector, también en dental y fisioterapia;
   - la mascota (`ruby.png`, con estética de barbería).

   Además, la app instalable se llama «Recepzia — recepcionista IA» (`manifest.ts`), no Ruby. Con versiones por sector, hay que decidir si «Ruby» es el producto, el plan o solo la barbería.
9. **A quién va dirigido.**
   - Metadatos del panel: «Recepcionista WhatsApp + CRM para barberías».
   - Web: «para negocios de citas».
   - El panel ya trae los sectores peluquería, estética y dental (`lib/vertical.ts`), mientras que la web dice que hoy solo barberías.
10. **Comentarios desfasados en el código del panel.**
    - «Logomark (gema rubí)» en `RubyMark`, aunque dibuja la campana.
    - «sage-olive primary» en el bloque `--action`, que es azul marino.
    - Las clases y variables se siguen llamando `ruby-*`.
11. **Estilo de ilustración.**
    - El panel usa renders de cerámica en 3D.
    - La web usa solo iconos de línea, sin cerámica.
    - La mascota no aparece en la web.
12. **Tema oscuro.** El panel guarda un selector `ruby-theme` en `localStorage` y tiene tokens oscuros, pero el bloque de marca los anula. Si hay un botón para cambiar de tema, no hará nada (**POR CONFIRMAR** en pantalla).
13. **Nombre del contacto en WhatsApp.** La maqueta de la web muestra «Recepzia» como nombre del contacto. Qué nombre ve de verdad el cliente final (el del negocio, Recepzia o Ruby) es **POR CONFIRMAR**.
14. **Llamadas a la acción mezcladas en la web.** «Abrir recepción», «Solicitar una demo» y «Quiero que me aviséis» llevan a lo mismo (pedir una demo o contacto).

---

## 7. Capturas que faltan

Hoy la web enseña el panel y el chat como **maquetas HTML**, no como capturas. No se ha encontrado ninguna captura real del panel en el servidor ni en la web.

**Datos ficticios para todas las capturas** (claramente inventados, sin parecido con clientes reales):
- Negocio: **«Barbería Ejemplo Demo»** (otros sectores: «Clínica Dental Ejemplo Demo», «Fisio Ejemplo Demo»).
- Profesionales: **«Barbero Uno»**, **«Barbero Dos»**.
- Clientes: **«Cliente Prueba A»**, **«Cliente Prueba B»**, **«Cliente Prueba C»**.
- Teléfonos: **+34 600 000 001**, **…002**, **…003** (rango claramente ficticio).
- Correos: `dueno@ejemplo.test`, `cliente-a@ejemplo.test`.
- Servicios y precios: los de la plantilla de `lib/vertical.ts` (Corte 30 min 15 €, Barba 20 min 10 €, Corte + Barba 45 min 22 €).
- Fechas: una semana inventada y fija, sin datos de la agenda real.

**Ojo:** el formulario de acceso (`components/auth/LoginForm.tsx`) trae accesos de demostración con nombres de negocio que podrían ser reales (**POR CONFIRMAR**). No hay que usarlos en las capturas.

| # | Pantalla | Para qué documento | Datos ficticios |
|---|---|---|---|
| 1 | Acceso (login) | Manual de uso, guía de alta (`docs/ALTA-BARBERIA.md`) | `dueno@ejemplo.test`, sin los accesos de demostración |
| 2 | Agenda del día / inicio del panel | Web (sustituir o completar la maqueta «El panel»), folleto, `docs/VENTAS.md` | 6–8 citas de «Cliente Prueba A/B/C» con Barbero Uno y Barbero Dos, con estados variados |
| 3 | Calendario semanal por profesional | Web (barbería: «Agenda por profesional»), folleto | Dos columnas (Barbero Uno y Barbero Dos), semana ficticia |
| 4 | Reservas (lista con estados) | Web y manual | Las mismas citas, con estados Confirmada, Pendiente y Cancelada |
| 5 | Lista de espera con un hueco rescatado | Web («El rescate»), folleto, `docs/GUION-VIDEO.md` | Cancela Cliente Prueba A; Cliente Prueba B ocupa el hueco |
| 6 | Conversación de WhatsApp (en el panel y en el móvil) | Web (sustituir la maqueta del móvil), vídeo, redes | Chat corto de Cliente Prueba C pidiendo cita; el negocio es «Barbería Ejemplo Demo» |
| 7 | Ficha de cliente | Manual | Cliente Prueba A, con historial inventado de 3 visitas |
| 8 | Métricas / Ingresos | Ventas (`docs/VENTAS.md`), web | Cifras redondas e inventadas, marcadas «datos de ejemplo» |
| 9 | Servicios y precios | Manual y guía de alta | La plantilla de barbería de `vertical.ts` |
| 10 | Ajustes (tono del asistente, horario) | Manual y web («Configuramos tu tono») | Horario L-V 10:00-20:00, ficticio |
| 11 | Estado vacío con ilustración de cerámica | Manual de marca (este documento) | Cuenta nueva sin citas («Aún sin citas») |
| 12 | Panel instalado en el móvil (PWA): icono en la pantalla de inicio y vista móvil | Manual, folleto | Mismos datos que la 2 |
| 13 | Alta de nuevo negocio (Orquestador) | Documentación interna | «Fisio Ejemplo Demo», para mostrar otro sector |
| 14 | Imagen de redes (OG) por sector (dental, fisio) | Web: hoy todas las páginas comparten `og.png` (**POR CONFIRMAR**) | Sin datos: solo marca y lema del sector |

---

## Qué falta (resumen)

- **Decisiones de marca pendientes:**
  - Unificar la tipografía: la de la web o la del panel.
  - Unificar los cremas.
  - Elegir un único dibujo de la campana.
  - Decidir qué significa «Ruby»: el producto, el plan o solo la barbería.
  - Elegir el dorado para texto.
  - Decidir si la mascota y la cerámica forman parte de la marca general o solo de la de barbería.
- **POR CONFIRMAR:**
  - La tipografía original del logotipo.
  - El uso de `lockup.svg`, `logo-bell.svg`, `favicon-512.png`, `bell-mark.svg` y de 19 de las 20 ilustraciones de cerámica.
  - `og:image` por página.
  - Los colores de `.pill-warn` y `.pill-dead`.
  - Si existe modo oscuro.
  - El nombre que ve el cliente en WhatsApp.
  - El tono real del asistente (su prompt).
  - Si los accesos de demostración del login usan nombres de negocios reales.
- **Recursos que no existen:**
  - Los archivos fuente del logo (Figma, AI o similar).
  - El logo en PNG en alta resolución con fondo transparente.
  - Versiones en un solo color (negro o blanco).
  - Normas de uso del logo.
  - Iconos o ilustraciones para sectores que no sean barbería.
  - Todas las capturas reales del panel (apartado 7).
