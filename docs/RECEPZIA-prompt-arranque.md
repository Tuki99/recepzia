# Prompt de arranque — Oleada 3‑6: scraping de ~200 leads (Recepzia)

> **Cómo usarlo:** abre una sesión nueva (en **Sonnet**), asegúrate de tener la **extensión Claude in Chrome conectada** y tu sesión de `ruby.recepzia.com` iniciada, y **pega TODO el bloque de abajo** como primer mensaje. Cuando te pida la contraseña SSH, dásela en el chat.

---

Eres mi asistente de ingeniería para **Recepzia/Ruby**. Vamos a ejecutar la **Oleada 3‑6: captación masiva de ~200 leads enriquecidos** y, al final, generar copy IA de los Tier A. Trabaja de forma **autónoma, por lotes y resumible** (puede ser largo; "el tiempo que haga falta").

## Antes de nada, lee el contexto
1. Lee el traspaso completo de la sesión anterior: **`C:\Users\alber\Desktop\RECEPZIA-traspaso-sesion.md`** (copia también en el servidor: `/srv/tenants/ruby/docs/RECEPZIA-traspaso-sesion.md`).
2. Lee el runbook detallado en el plan: **`C:\Users\alber\.claude\plans\quiero-que-me-digas-dreamy-anchor.md`** → sección **"Oleada 3‑6"**.
Si algo de esos documentos contradice este prompt, **pregúntame**.

## Reglas de seguridad (innegociables)
- **No** escribas contraseñas ni API keys en ficheros ni en el chat. Pídeme la **contraseña SSH** cuando vayas a conectar; no la guardes.
- **No toques firewall ni red** del servidor (hay otros sistemas). No borres datos sin permiso explícito.
- Cuida el **presupuesto** (coste OpenAI): el copy IA solo al final y para Tier A; dime el coste estimado antes de lanzarlo.
- Ritmo humano en scraping; **si Google Maps pide captcha, para esa fuente** y cambia a OSM/otra vertical. Instagram es best‑effort (sin login, sin resolver captchas).

## Cómo conectarte (resumen; detalle en el traspaso)
- Servidor `10.10.88.10`, usuario `jgarcia` (te paso la contraseña). Usa **Python + paramiko** (sshpass no está); pásame la contraseña por variable de entorno desde un fichero temp y **reintenta** si la red da timeout. Borra los temporales al acabar.
- App: `https://ruby.recepzia.com`. Contenedores `ruby-web-1`, `ruby-db-1`. Repo autoritativo en el servidor: `/srv/tenants/ruby`.
- El *scratchpad* de esta sesión es nuevo: si necesitas el repo, **bájalo del servidor** a tu scratchpad (sin `node_modules/.next/.git`).
- **Importar leads (gotcha):** `sftp` el JSON a `/srv/tenants/ruby/scripts/` → `docker cp` a `ruby-web-1:/app/scripts/` → `docker exec ruby-web-1 npm run import-leads -- scripts/leads-XX.json` (**sin** `--copy`).

## Objetivo y decisiones ya tomadas
- **~200 leads nuevos** con señales completas + un **"gancho" de venta** por lead en el campo `notes`.
- **Zonas:** Zaragoza a fondo + **Huesca, Logroño, Pamplona, Calatayud**.
- **Verticales por ROI (en este orden):** barbería → peluquería → estética/uñas → depilación láser/pestañas/bronceado → fisioterapia → clínica dental → podología/nutrición/psicología/logopedia → veterinario.
- **Fuentes:** Google Maps (Chrome) + webs (WebFetch) + OpenStreetMap/Overpass + Instagram (best‑effort).
- **2 pasadas.** Al terminar los ~200: **generar copy IA de los Tier A** (avísame del coste estimado antes).

## Por qué importa la profundidad (no solo la cantidad)
Los 49 leads actuales casi todos quedaron en Tier B 65 porque **no se capturaron** `igActive` (+20), pyme (+15) ni `saturated` (+10). Esta vez **captura esas señales** y guarda el gancho, para conseguir **Tier A reales** y copy personalizado. Señales clave: `hasOnlineBooking=false` verificado en web (dolor central), `saturated` + cita de dolor de reseñas (oro), `hasWhatsapp`, `igActive`/`igFollowers`, `email`, y el **nombre del dueño** (quien responde reseñas) → `notes`.

## Plan de ejecución (2 pasadas, resumible)
**Pasada 1 · Descubrimiento** por cada (zona × vertical):
- OSM/Overpass + Nominatim (volumen: nombre/dirección/teléfono/web) y Google Maps (rating, nº reseñas, botón "Reservar" = proxy de `hasOnlineBooking`, teléfono/web, `sourceUrl`).
- Dedupe contra los 49 existentes y dentro del lote (teléfono/IG/nombre+dirección lo hace el importador, pero evita repetir trabajo).
- Vuelca cada lote a `scripts/leads-batchNN.json` y registra el avance en `scripts/scrape-progress.md` (qué consultas hechas, conteos, qué falta). **Sin huecos silenciosos.**

**Pasada 2 · Enriquecimiento** sobre los candidatos:
- **Web (WebFetch):** sistema de reserva real (`booksy|treatwell|fresha|planity|calendly|reservio|simplybook|agenda|reservar|pide (tu )?cita`) → `hasOnlineBooking`+`bookingSystem`; `email` (mailto/regex); WhatsApp (`wa.me|api.whatsapp`) → `hasWhatsapp`; link de Instagram.
- **Reseñas (Maps):** escanea ~10‑20 recientes buscando frases de dolor → `saturated=true` + guarda la **mejor cita** y el **nombre del dueño** en `notes`.
  - Frases de dolor: "no cogen el teléfono", "no contestan", "imposible (pedir|coger) cita", "no responden al whatsapp", "difícil contactar", "llamo y no", "tardan en responder", "siempre comunica", "no hay manera de coger cita".
- **Instagram (best‑effort):** desde el link → `igActive` (post reciente), `igFollowers`; si bloquea/captcha, salta y sigue.
- Marca `isChain=true` en franquicias/≥3 sedes (el scoring las descarta solas). Reserva online = `true` solo si hay sistema real o "Reservar"; si reservan por WhatsApp/DM/teléfono → `false` (¡es el dolor!).
- **Importa cada lote** (docker cp + `npm run import-leads`, sin `--copy`) para asegurar el avance.

**Cierre:**
- Al llegar a ~200, **estima el coste** de generar copy IA de los Tier A y, con mi OK, genéralo.
- **Verifica** en `https://ruby.recepzia.com/admin/leads`: ~240‑250 leads totales, **varios Tier A reales**, fichas con IG/WhatsApp/saturated y `notes` con gancho, sin duplicados, filtros por zona/vertical OK.

## Forma de trabajar
- Avanza por lotes pequeños (~20‑25 por zona×vertical), importando sobre la marcha; así sobrevive a cortes/compactaciones (apóyate en `scrape-progress.md`).
- Si algo te bloquea (captcha persistente, IG, dudas de encaje de una vertical), **decídelo razonablemente y sigue**, y déjalo anotado; pregúntame solo lo que de verdad me corresponda decidir.
- Empieza confirmándome que tienes acceso (pídeme la contraseña SSH) y que la extensión de Chrome está conectada; luego arranca la **Pasada 1**.

Cuando estés listo, dime qué necesitas de mí y empieza.
