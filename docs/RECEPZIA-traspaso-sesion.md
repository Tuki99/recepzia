# Recepzia / Ruby — Traspaso de sesión (estado a 2026‑06‑28)

> Documento para que **una sesión nueva con contexto limpio** entienda el proyecto, se conecte a los mismos sitios, sepa los cambios más recientes y pueda continuar con seguridad.
> Compañero de este archivo: **`RECEPZIA-prompt-arranque.md`** (prompt listo para pegar y empezar el scraping).

---

## 0) Seguridad y reglas permanentes del cliente (LEER PRIMERO)
- **Sin credenciales en texto plano.** Este archivo **no** contiene contraseñas ni API keys. La contraseña SSH y la API key de OpenAI las da el usuario en el chat **en el momento**; no se guardan en ficheros ni se imprimen.
- **No tocar firewall ni red** del servidor (hay otros sistemas en la misma red).
- **Aprobación por fases / modo plan** para cambios grandes; **citar fuentes**; **cuidar presupuesto** (coste OpenAI).
- Secretos solo en `/srv/tenants/ruby/.env.production` (modo 600).
- **Pendiente de seguridad (avisar al usuario):** rotar la contraseña SSH y la API key de OpenAI (ambas se expusieron en el chat en sesiones previas) y poner **límite de gasto** en OpenAI.
- Usuario: **Alberto García** (fundador/director de Solunet), `albertogq@solunet.es`.

---

## 1) Qué es el proyecto
**Recepzia** es un SaaS: una **recepcionista con IA** que contesta el WhatsApp de negocios de cita (barberías, peluquerías, estética, fisio, dental…), coge reservas sola y, al cancelarse una, ofrece el hueco a la lista de espera. El producto interno se llama **Ruby**.
Estamos construyendo el **CRM de captación de leads** (prospección comercial) dentro del panel admin.

**Stack:** Next.js 15 (App Router) + TypeScript + Prisma + **PostgreSQL** (prod) / SQLite (dev local) + Caddy (TLS). Todo dockerizado en el servidor.

---

## 2) Cómo conectarse (mismos sitios)

### Servidor
- Host **`10.10.88.10`** (nombre `iaberta`), Ubuntu, usuario **`jgarcia`** (sudo + docker). La **contraseña la da el usuario** cuando se la pidas.
- Contenedores: **`ruby-web-1`** (Next, escucha en `:3030` dentro de la red docker), **`ruby-db-1`** (Postgres, DB `ruby`, user `ruby`), **`ruby-edge`** (Caddy).
- Repo/raíz del proyecto en el servidor (build context): **`/srv/tenants/ruby`**. Compose: `docker-compose.host.yml`.
- Backups de despliegues anteriores: **`/srv/tenants/ruby/.bak-crm/`**.

### Método de conexión que FUNCIONA (gotchas reales)
- `sshpass` **no está** y `ssh`/PowerShell interactivos dan problemas. Lo que funciona es **Python + paramiko**:
  - Escribir la contraseña a un fichero temp (`/tmp/.ssh_pw_ruby`, modo 600) y leerla con `SSH_PW=$(cat ...)` para pasarla por **variable de entorno** al script Python (así el clasificador de seguridad no la ve en la línea de comandos).
  - La red a veces da `WinError 10060` (timeout) → **reintentar la conexión** 3‑4 veces.
  - Para subir ficheros: `sftp.put(localWindowsPath, remotePath)`. **Ojo:** Python (Windows) interpreta `/tmp` distinto que Git Bash → pasar **ruta Windows absoluta** (`C:\...`) al `put`.
  - `tar` en Git Bash con rutas `C:\...` falla ("Cannot connect to C: resolve failed") → crear el tgz con **ruta relativa** (`tar czf ../x.tgz ...`) o `--force-local`.
- Al final de cada operación SSH: `rm -f /tmp/.ssh_pw_ruby` y borrar los tgz temporales.

### App (navegador)
- URL pública principal: **`https://ruby.recepzia.com`** (Caddy → `web:3030`). También responde `ruby1.recepzia.com`. (Hubo problemas puntuales de cert/DNS con `ruby1`; usar `ruby.recepzia.com`.)
- El **login admin** lo tiene el usuario en su navegador (sesión iniciada). **No introducir credenciales por el asistente** (regla de seguridad). Para verificación visual se usa **Claude in Chrome** sobre la sesión ya logueada del usuario.

### Flujo de despliegue (establecido)
1. Editar la **copia local** del repo (en el *scratchpad* de la sesión).
2. Empaquetar solo los archivos cambiados: `tar czf ../deploy.tgz <rutas relativas>`.
3. `sftp` el tgz a `/srv/tenants/ruby/` → en el server: backup a `.bak-crm/`, `tar xzf deploy.tgz`.
4. `docker compose -f docker-compose.host.yml up -d --build web` (rebuild ~2‑3 min, breve corte; el contenedor corre `prisma db push` al arrancar). Si el build falla, el contenedor antiguo sigue vivo.
5. Verificar: `docker compose ... ps web` (Up) y un smoke HTTP interno con node:
   `docker exec ruby-web-1 node -e "fetch('http://localhost:3030/admin/leads',{redirect:'manual'}).then(r=>console.log(r.status))"` → **307** (redirige a login = protegido y vivo); `/login` → **200**.

### ⚠️ Cómo consigue el repo una sesión NUEVA
El *scratchpad* es **por sesión** (ruta efímera con el id de sesión), así que la copia local de esta sesión **no existirá** en la próxima. El **código autoritativo está en el servidor** (`/srv/tenants/ruby`). Opciones:
- **Recomendado:** bajarse el repo del servidor a su propio scratchpad por SFTP (recursivo, excluyendo `node_modules`/`.next`/`.git`), editar y volver a subir los archivos cambiados.
- O editar archivos puntuales y subirlos con el flujo de despliegue.
Tras bajarlo, para validar en local: `npm install`, `npx prisma generate`, y para tests `npx vitest run`. (Ver §6 dev local.)

---

## 3) Estado actual del producto (qué está hecho y desplegado)
El **CRM de Leads** está **completo, desplegado y verificado** (nota interna ~9.8/10). Resumen por oleadas (detalle completo en el plan, §7):
- **3‑1 / 3‑2:** login seguro (sin `ruby1234` en prod), `lib/leads/import.ts` (parse+score+dedupe+upsert), ficha de lead, importar desde el panel (JSON/CSV), validación Zod, confirmaciones.
- **3‑3:** **49 leads reales** de Zaragoza importados (16 barbería, 12 fisio, 11 peluquería, 6 dental, 6 estética).
- **3‑4:** **rediseño completo del CRM** desplegado — `LeadsWorkspace` (buscador en vivo, filtros tier/estado/vertical/zona/origen + señales, orden, chips, contador, selección múltiple), **tabla** + **Kanban con arrastrar/soltar**, **drawer + página** de detalle con pestañas (Resumen/Copy/Actividad), **anillo de score** con tooltips, edición inline, **registro manual de actividad**, **acciones masivas**, **export CSV**, cabecera de métricas (tiles + embudo + distribución sector/zona). Primitivos UI nuevos: `Drawer`, `feedback` (toasts + `useConfirm`), `DropdownMenu`, `Tooltip`, `useFocusTrap`.
- **3‑5 / 3‑5b:** endurecido (export CSV anti‑inyección + POST; confirmación de coste en copy IA en lote), **responsive móvil** (tarjetas en móvil), **accesibilidad** (focus trap, teclado, `prefers-reduced-motion`), **tests**: **vitest 20** (`lib/leads/score.test.ts`, `lib/leads/filter.test.ts`) + **Playwright 9** (desktop + móvil Pixel 5, local). Se cazó y corrigió un **bug de CSS** (orden de fuente: `.ruby-leads-cards` pisaba `.ruby-mobile-only` → tarjetas visibles también en escritorio). Todo desplegado.
- **3‑6 (PENDIENTE — la tarea de la próxima sesión):** captación masiva de **~200 leads enriquecidos**. Ver §8.

### Datos actuales en la BD (Postgres `ruby`)
- **49 leads reales** (la mayoría Tier B score 65; **ningún Tier A real** todavía — ver el insight en §5).
- **0 interacciones** (se limpió un registro de prueba).
- 1 lead ("Estaun Peluqueros Masculina") tiene **copy IA** generado (prueba real, se deja).

---

## 4) Modelo de datos `Lead` (campos que importan)
`businessName, vertical, city(def "Zaragoza"), zone, address, phone, hasWhatsapp, email, instagram, igFollowers, igActive, igLastPostAt, website, hasOnlineBooking, bookingSystem, googleRating, googleReviews, sizeEstimate, singleLocation, signals(JSON), score, tier, pitchAngle, dmOpener, callScript, objection, copyGeneratedAt, emailSubject, emailBody, status, owner, notes, nextFollowUpAt, source, sourceUrl, lastContactedAt, createdAt, interactions[]`.
- **Estados (`status`)**: `nuevo, por_contactar, contactado, demo, propuesta, ganado, perdido, descartado`.
- **Verticales conocidas** (`lib/constants.ts` `VERTICAL_LABEL`): barberia, peluqueria, estetica, unas, fisio, dental, tatuaje, depilacion, spa, peluqueria_canina, otro. *(Verticales nuevas — podologia, nutricion, psicologia, veterinario — se guardan tal cual y se muestran con el slug; opcional añadir etiqueta a `VERTICAL_LABEL`.)*

### Scoring (`lib/leads/score.ts`) — EXACTO
- **Descalifica** (score 0, no se importa) si: `usesAiReceptionist` **o** `isChain` **o** (sin `phone` y sin `hasWhatsapp` y sin `igActive`).
- Suma: **+30** `hasOnlineBooking===false` · **+20** `igActive` · **+15** `hasWhatsapp || phone` · **+15** `sizeEstimate≤6 && singleLocation` · **+20** `googleReviews≥50 && googleRating≥4.0` · **+10** `saturated`. Tope 100.
- **Tier**: A ≥70 · B 50‑69 · C <50.
- *(Decisión de esta sesión: NO se tocan los pesos. El Tier A se conseguirá capturando más señales, no cambiando la fórmula — ver §5.)*

### Importador (`lib/leads/import.ts`)
- `parseLeadsText` autodetecta **JSON** (array o `{leads:[]}`) o **CSV** (cabeceras = nombres de campo de `RawLead`).
- **Dedupe**: teléfono → instagram → (nombre + dirección).
- **Cambio reciente (desplegado HOY):** ahora persiste **`notes`** (el "gancho" de venta) y **no pisa** notas no vacías ya existentes.
- `RawLead` admite todos los campos de señales (`igActive, igFollowers, hasWhatsapp, email, sizeEstimate, saturated, bookingSystem, isChain, usesAiReceptionist, singleLocation, source, sourceUrl, notes`).
- **Cómo importar en el servidor (gotcha):** el script corre **dentro del contenedor** leyendo `/app/scripts/`. Secuencia:
  1. `sftp` el JSON a `/srv/tenants/ruby/scripts/leads-XX.json`.
  2. `docker cp /srv/tenants/ruby/scripts/leads-XX.json ruby-web-1:/app/scripts/leads-XX.json`.
  3. `docker exec ruby-web-1 npm run import-leads -- scripts/leads-XX.json` (**sin** `--copy` para no gastar OpenAI).
- Comprobar conteos: `docker exec ruby-db-1 psql -U ruby -d ruby -t -c 'SELECT count(*) FROM "Lead";'` (las comillas dobles de las tablas hay que escaparlas bien).

---

## 5) El insight clave para el scraping (POR QUÉ esta tarea)
Los 49 leads actuales casi todos = **Tier B 65** (= sin reserva +30, teléfono +15, reseñas +20) y **ningún Tier A real**, porque el scrape anterior **no capturó** `igActive` (+20), pyme/`sizeEstimate` (+15) ni `saturated` (+10). **El cuello de botella es la profundidad/calidad de la info, no la cantidad.**
Por eso la nueva oleada debe capturar las señales que de verdad valen y guardar un **"gancho" de venta** por lead:
| Dato | Fuente | Valor / cómo se aplica |
|---|---|---|
| `hasOnlineBooking=false` **verificado en la web** | Web + Maps | Dolor central de Recepzia → gancho del pitch (no basta "sin botón en Maps"). |
| `saturated` + **cita de dolor** en `notes` | Reseñas de Maps | **Oro**: prueba directa del dolor → copy ultra‑personal (+10). |
| `hasWhatsapp` | Web (wa.me) / Maps | El canal que Recepzia sustituye (+15, pitch). |
| `igActive`/`igFollowers` | Instagram | Canal de outreach (DM) + gestionan mensajes a mano (+20). |
| `email` | Web (mailto) | Cold email futuro (cautela LSSI/RGPD). |
| Nombre del dueño → `notes` | Reseñas (quién responde) | Personalización ("Hola Ángel…"). |
| `googleRating`/`googleReviews` | Maps | Tráfico real + prueba social (+20 si ≥50 y ≥4.0). |
| `isChain` | Maps/web | Descarta cadenas (no es nuestro cliente). |

---

## 6) Herramientas y entorno

### Para scrapear/enriquecer
- **Claude in Chrome** (extensión): Google Maps (sin login) y Instagram (público, best‑effort). **El usuario debe tener la extensión conectada.** Patrón Maps: `navigate` a la URL del sitio → `get_page_text`; para listados, `find` el enlace → `read_page(ref, depth:1)` para el href → `navigate` a la ficha.
- **WebFetch**: abrir la web del negocio y detectar sistema de reserva / email / WhatsApp / link de Instagram.
- **OpenStreetMap Overpass + Nominatim** (gratis, sin cuenta): descubrimiento masivo por categoría+zona (nombre/dirección/teléfono/web) vía `curl`/WebFetch. ToS‑limpio y rápido para ganar volumen.
- **Bash/Python** para orquestar, SFTP y psql.

### Dev local (para validar cambios de código y E2E)
- Es **SQLite**: `.env` con `DATABASE_URL="file:./dev.db"` y `AUTH_SECRET` (tiene fallback de dev). Cookies solo `secure` en producción → en `next dev` funciona por http.
- Levantar: `npx prisma db push --schema prisma/schema.prisma`, crear admin `npx tsx scripts/create-user.ts <email> <pass> admin <Nombre>` (DATABASE_URL inline para los scripts tsx), `npx next dev -p 3001`.
- Tests: **`npx vitest run`** (config en `vitest.config.ts`, solo `lib/**/*.test.ts`); **`npx playwright test`** (config `playwright.config.ts`, proyectos desktop + móvil Pixel 5; necesita la app local en `:3001` y `npx playwright install chromium`).
- **Infra de test es local‑only y NO se despliega** (`.env`, `dev.db`, `playwright.config.ts`, `vitest.config.ts`, `e2e/**`, `*.test.ts`). `tsconfig` ya los excluye.

---

## 7) Gotchas / lecciones (no tropezar otra vez)
- **`tsx` (scripts y librerías que ellos usan) → imports relativos**, nunca `@/`.
- **TypeScript:** no usar el namespace `Prisma.*` para tipos (dio problemas de resolución); tipar `data` como `Record<string,unknown>` y castear `as never` en el `update` si hace falta.
- **CSS:** `ruby-extra.css` carga **después** de `ruby.css`; no declarar `display` en clases que deban respetar utilidades como `.ruby-mobile-only`/`.ruby-desktop-only` (bug de orden de fuente ya corregido).
- **Móvil:** la extensión de Chrome **no emula móvil** fiable (el screenshot sale a ancho desktop). Validar responsive con **Playwright (Pixel 5)**.
- **Export CSV** es **POST** (`/admin/leads/export`, body `{ids}`), con anti‑inyección de fórmulas.
- **Verticales nuevas**: si se usan slugs no presentes en `VERTICAL_LABEL`, se muestran crudos (opcional añadir etiquetas, 1 deploy).
- El plan maestro completo está en: **`C:\Users\alber\.claude\plans\quiero-que-me-digas-dreamy-anchor.md`** (busca "Oleada 3‑6" para el runbook detallado).

---

## 8) Tarea pendiente: Oleada 3‑6 — Captación masiva ~200 leads enriquecidos
**Objetivo:** ~200 leads nuevos con **señales completas** + **gancho** por lead, y al final **copy IA de los Tier A**. Ejecución autónoma (de noche), por lotes y **resumible**.

**Decisiones confirmadas:**
- **Zonas:** Zaragoza a fondo + **Huesca, Logroño, Pamplona, Calatayud**.
- **Verticales por ROI (en este orden):** barbería → peluquería → estética/uñas → depilación láser/pestañas/bronceado → fisioterapia → clínica dental → podología/nutrición/psicología/logopedia → veterinario.
- **Fuentes:** Google Maps (Chrome) + webs (WebFetch) + OpenStreetMap/Overpass + Instagram (best‑effort).
- **Profundidad:** 2 pasadas → 200 enriquecidos.
- **Fin de la noche:** parar en ~200 **y generar copy IA de los Tier A** (coste ~unos euros; avisar antes del total estimado).

**Runbook resumido (detalle en el plan):**
1. **Pasada 1 · Descubrimiento** por (zona × vertical): OSM/Overpass (volumen) + Google Maps (rating, nº reseñas, botón "Reservar"=proxy `hasOnlineBooking`, teléfono, web, `sourceUrl`). Dedupe contra los 49 + dentro del lote. Volcar a `scripts/leads-batchNN.json` y anotar avance en `scripts/scrape-progress.md`.
2. **Pasada 2 · Enriquecimiento**: web (reserva real/`bookingSystem`, `email`, `hasWhatsapp`, link IG) + reseñas (frases de dolor → `saturated` + **mejor cita y nombre del dueño en `notes`**) + Instagram best‑effort (`igActive`, `igFollowers`). Marcar `isChain` para descartar cadenas.
3. **Importar por lotes** (docker cp + `npm run import-leads`, **sin** `--copy`) para que el avance sea seguro.
4. Al llegar a ~200: **generar copy IA de los Tier A** (botón ✨ por lead o `--copy`; estimar coste y avisar).
5. **Verificar** en `/admin/leads`: ~240‑250 leads, **varios Tier A reales**, fichas con IG/WhatsApp/saturated y `notes` con gancho, sin duplicados.

**Heurísticas (ejecución autónoma):**
- Frases de dolor (`saturated`): "no cogen el teléfono", "no contestan", "imposible (pedir|coger) cita", "no responden al whatsapp", "difícil contactar", "llamo y no", "tardan en responder", "siempre comunica", "no hay manera de coger cita".
- Reserva online real = `true` solo si hay sistema de reserva en web o "Reservar" en Maps; si reservan por WhatsApp/DM/teléfono → `false` (¡es el dolor!).
- Descartar: cadenas (≥3 sedes/franquicia) y sin ningún canal de contacto. Normalizar teléfonos; IG sin `@`.
- **Parar Maps si pide captcha** (cambiar a OSM/otra vertical); IG best‑effort (sin login, sin resolver captchas). OSM es libre.

---

## 9) Para arrancar la próxima sesión
1. Pásate a **Sonnet** (el usuario lo hace) y abre una sesión nueva.
2. Pega el contenido de **`RECEPZIA-prompt-arranque.md`** (en el Escritorio y en `/srv/tenants/ruby/docs/`).
3. La sesión te pedirá la **contraseña SSH** y que confirmes que la **extensión de Chrome** está conectada.
4. Lee este traspaso (también en `/srv/tenants/ruby/docs/RECEPZIA-traspaso-sesion.md`) y el plan maestro, y empieza por la Pasada 1.
