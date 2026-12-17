# Estado — Ruby (Recepzia)

## 🎨 HITO (17 jun 2026): NUEVO DESIGN SYSTEM "Recepzia" aplicado — VERIFICADO (Fase 1)
Giro visual de 180°: de **dark luxe rubí + Instrument Serif** a **boutique-hotel claro** (crema
`--paper-1 #F4ECDC` + navy ink `#15375A` + brass `#C9A24B`, acento guild burdeos `#A8423B`,
acción verde sage `#6E9A46` claymorphism; tipos **Bricolage Grotesque** display + **Hanken Grotesk**
body + **Spline Sans Mono**). El DS vino en `C:\Users\alber\Downloads\flow-videos\Design system para CRM (1).zip`
(extraído en `_ds_extract/`): tokens en `_ds/.../tokens/` + 18 pantallas `.dc.html` + assets.

**Estrategia (clave):** la app tiene ~250 clases `.ruby-*` que referencian variables (`--bg-*`,
`--fg-*`, `--ruby`, `--gold`, `--success`…). Se **remapearon esas variables** a la paleta Recepzia
mediante un bloque `:root[data-theme]{}` (especificidad 0,2,0 → gana a los bloques dark/light viejos)
añadido en `app/ruby.css`. Resultado: **las 15 pantallas cambiaron de piel sin tocar el markup React.**
Cambios hechos:
- `app/layout.tsx`: fuentes next/font (Bricolage/Hanken/Spline), `data-theme="light"` por defecto, inyección inline `--ruby #A8423B` / `--gold #C9A24B`.
- `app/ruby.css`: bloque de tokens Recepzia + `body::before` (light pools brass/navy) + botones **clay** (primary verde, gold brass, pill) + nav activo burdeos + brand-mark crema.
- `components/ui.tsx`: `RubyMark` ahora dibuja la **campana de recepción** (brass dome + navy base) con variables del DS.
- Assets del DS copiados a `public/recepzia/` (bell-mark.svg, iconos de servicio, avatares, props).
- **Verificado en navegador** (dashboard, reservas, móvil): crema + sidebar burdeos + campana + botón verde clay + badges + tabla. Type-check OK, sin errores de consola.

**Fase 2 (pulido fino) — HECHA y con build OK (`npm run build` 19/19 rutas):**
- ✓ Chips de filtro activos a navy sólido (`--ink-800` + texto `--paper-0`), igual que el DS (verificado computed `rgb(21,55,90)`). También segmented-active suavizado y scrollbar a `--paper-4`.
- ✓ Empty states con **render cerámico PNG flotante** (`EmptyState` usa `/recepzia/barber-chair.png` por defecto, animación `rubyFloat` + respeto a `prefers-reduced-motion`; prop `image` configurable, `image={null}` cae al icono).
- ✓ `app/ruby-extra.css` repasado: nichos de marca (login/asistente) a crema; simulador WhatsApp se queda oscuro a propósito; auth glow a brass/navy.
- ✓ Sin hex/oklch oscuros hardcodeados en los `.tsx` (grep limpio).

**Sigue pendiente (decisiones de criterio, NO bloqueante):**
- ✓ RESUELTO: toggle de tema eliminado del UI (Shell.tsx, sidebar + móvil; hook `useTheme` fuera). DS es light-only. Type-check + lo demás OK.
- Secciones navy del orquestador `/admin` (Flota): el DS las pinta sobre `--ink-900`; ahora heredan crema (funciona, pero no es el contraste navy del DS).
- Iconos de servicio cerámicos en tablas: el DS mapea nombre→PNG (`scissors.png`, `clipper.png`…); la app usa Icon SVG + color. Mapeo por nombre es frágil → no integrado.
- Avatares de cliente: se mantienen **iniciales + hue** (mejor producto/escala que los PNG demo del DS).
- Script one-off `scripts/recolor-tenants.mjs` (realineó branding de tenants en BD); inocuo, se puede borrar.

**DEPLOY del rediseño a `ruby.recepzia.com` (17 jun) — PREPARADO, BLOQUEADO por conectividad:**
- DNS ✓ `ruby.recepzia.com → 5.181.47.71` (es `ruby`, no `ruby1`). Pero `:443` NO responde aún (falta el vhost en el Caddy compartido del host, o enrutado 80/443 de la IP virtual).
- Artefactos listos: `.env.production` generado (secretos `AUTH_SECRET`/`POSTGRES_PASSWORD` aleatorios; IA y WhatsApp vacíos por decisión del usuario). `deploy/ruby.caddy` corregido a `ruby.recepzia.com`. `deploy/docker-compose.host.yml` publica web en `172.17.0.1:3032` (sin Caddy propio, no choca con el host poblado). Build prod OK.
- BLOQUEO: el server `10.10.88.10` es IP interna y no responde desde la máquina de Alberto (ping falla) → falta VPN/ruta. SSH host configurado: `estudio-lab` (10.10.88.10, user jgarcia, clave `id_ed25519_chairos`).
- Plan al recuperar conectividad (vía `ssh estudio-lab`, decidido: ejecuta Claude, IA off): 1) recon read-only de `/srv/tenants/ruby` + Caddy compartido; 2) rsync código + `.env.production`; 3) `docker compose -f deploy/docker-compose.host.yml up -d --build`; 4) verificar `prisma db push` en logs; 5) seed/owner; 6) añadir bloque `ruby.recepzia.com` al Caddy compartido + reload (CUIDADO infra compartida); 7) `curl -I https://ruby.recepzia.com` → 200.

## 🔌 EN CURSO (jun 2026): WhatsApp SIN Meta (driver Baileys) — CONSTRUIDO, NO VERIFICADO
Alberto no puede/quiere usar Meta Cloud API. Se añadió un **segundo driver de WhatsApp no oficial (Baileys, QR)**, conmutable por tenant (`Tenant.waDriver` = "meta" | "baileys").
- **Construido y compila**: `lib/wa/baileys.ts` (singleton global, `useMultiFileAuthState` en `.wa-sessions/<tenant>`, QR a dataURL, reconexión por código de cierre, ingest de mensajes → `handleIncomingMessage`), endpoint `app/api/wa/baileys/route.ts` (connect/status/logout, owner+), dispatcher en `lib/wa/send.ts` (`dispatchSend` enruta por `waDriver`), UI `components/whatsapp/WhatsAppConnect.tsx` (toggle Meta/QR + flujo QR con aviso de riesgo de baneo). `next.config.mjs` marca baileys/pino/qrcode como `serverExternalPackages`.
- **🚧 BLOQUEO (no resuelto en este entorno)**: la conexión QR NO llega a generarse aquí.
  - Única versión instalable en este entorno: `@whiskeysockets/baileys@7.0.0-rc13` (release candidate) → cierra con **code=500 (badSession)** antes del QR.
  - La estable `@6.7.23` (dist-tag `legacy`) **no instala**: arrastra una dependencia **git** que este entorno no puede clonar ("Could not read from remote repository"). Igual con `@6.7.18`.
  - Descartado red: `web.whatsapp.com` responde 200 desde el server → es la librería rc13, no la conexión.
- **Veredicto honesto (red-team)**: la vía no oficial es **frágil** — ni siquiera se puede fijar una versión estable aquí. No es base fiable para un producto de pago. Recomendación pendiente de hablar con Alberto: **resolver por qué Meta está descartado** (¿número?, ¿verificación de negocio?), porque la alternativa es arena movediza. Si se sigue con Baileys, validar el QR **en su server** (Node real, sin el bloqueo de deps git) fijando una versión que funcione.
- **Siguiente acción concreta**: o (a) reintentar instalar Baileys estable en el server destino y validar QR end-to-end, o (b) reconsiderar Meta. Decisión de Alberto.

## ⭐ HITO PREVIO (jun 2026): SaaS MULTI-TENANT + login S-tier — VERIFICADO
Refactor de single-instance a **multi-tenant con aislamiento total**:
- `Tenant` = la barbería (config + branding + número WhatsApp propio). Toda entidad lleva `tenantId`.
- Aislamiento forzado en `lib/tenant-db.ts` (`tenantDb(tenantId)`: extensión Prisma que inyecta tenantId en cada query). Política: `findFirst`/`updateMany`/`deleteMany`, nunca `findUnique`/`update` por id; en `create` añadir tenantId explícito.
- Contexto en `lib/ctx.ts` (`requireTenantContext`, `requireRoleInTenant`, `getTenantContextStrict`, `requireAdmin`).
- Admin (tenantId null) → orquestador `/admin` real (flota agregada) + "Entrar al panel" (cookie `ruby_tenant`).
- Webhook WA enruta por `waPhoneNumberId`. Login endurecido: bloqueo 5 intentos/15min, IP, auditoría, sin enumeración, demos solo en dev. `/api/health`. Error boundary `app/error.tsx`.
- Seed = admin + 2 barberías (Klasse Zaragoza, Fade Room Madrid). **Verificado: no se ven entre sí.** Build OK.
- ⚠️ El SERVER tiene la versión PRE-multi-tenant desplegada; falta redesplegar. Ver memoria `project_ruby.md`.

## Objetivo
Producto tier-S vendible: recepcionista WhatsApp + CRM para barberías. Bot híbrido (reglas + Claude), dashboard por roles, killer feature = recuperación automática de huecos por afinidad de barbero.

## Estado: MVP COMPLETO Y VERIFICADO EN NAVEGADOR ✓ · build de producción OK ✓

Construido desde cero (decisión de Alberto). Reutiliza el **sistema de diseño** de `ruby-design/` (CSS propio dark + rubí/champán, Instrument Serif). Backend nuevo.

### Verificado funcionando
- Login + 3 roles (admin / owner / barber) con RBAC en server (`requireRole`) y middleware (`/admin`).
- Agenda con datos reales, timeline del día, equipo, próximas citas.
- Reservas (filtros + acciones), Clientes (alta/búsqueda), Servicios, Barberos, Métricas, Ingresos, Actividad, Ajustes, Nueva reserva.
- **Bot WhatsApp**: flujo de reserva completo end-to-end (servicio→barbero→hueco real→cliente nuevo→cita creada), cancelar, info, mis citas. Verificado vía `/api/sim`.
- **Killer feature**: cancelar dispara `recoverGapForBooking` → ofrece el hueco al cliente de la lista de espera con afinidad por ese barbero. Verificado: "Hueco de 09:30 ofrecido a Cristian Molina (afinidad con Jhon)".
- Orquestador `/admin` (flota de tenants + estado del sistema).
- Responsive (sidebar → tab inferior móvil).
- `npm run build` pasa (type-check OK, 18 rutas, ~102kB First Load JS).

## Stack
Next.js 15 (App Router) · Prisma · SQLite (dev) → PostgreSQL (prod) · auth propia (jose JWT + bcrypt) · Meta WhatsApp Cloud API · Claude Haiku (NLU, opcional con degradación a reglas).

## Decisiones no obvias
- **Auth propia** en vez de NextAuth v5 beta (más fiable y en control). JWT edge-safe en `lib/jwt.ts` para el middleware; bcrypt+cookies en `lib/auth.ts`.
- **Sin Tailwind**: se usa el sistema CSS propio `app/ruby.css` (portado de ruby-design) + `app/ruby-extra.css` (login, simulador, orquestador, toggles).
- **Fuentes self-hosted** vía `next/font` (no `<link>` externo): evita FOUT/cuelgues y reskin por barbería vía custom props inline en `<html>`.
- **Branding por tenant**: `--ruby`/`--gold` se inyectan inline en `<html>` (ganan a la regla `[data-theme]`).
- **Sin Redis/BullMQ en el MVP**: recordatorios/recuperación son funciones directas; en prod → cola.
- Bot degrada a reglas si no hay `ANTHROPIC_API_KEY`. NLU: prioridad cancel/reschedule/my_appointments ANTES que book (comparten "cita").

## Gotcha importante (SQLite + Windows)
No ejecutar el `seed` con el dev server levantado: SQLite serializa escrituras y, si quedan procesos `node` huérfanos, se produce deadlock del lock (el seed parece colgarse). Si pasa: parar el dev server, matar procesos node de ruby, `rm prisma/dev.db*`, `prisma db push`, sembrar. El seed termina con `process.exit(0)` (Prisma mantiene vivo el event loop si no).

## Asistente IA + multi-proveedor + acciones (jun 2026) ✓ build OK
- **Asistente del local** en `/dashboard/asistente` (owner/admin). Chat sobre datos reales vía tool-calling.
- **Proveedor conmutable** `lib/ai/llm.ts`: openai (ChatGPT) | ollama (local) | anthropic (Claude). Var `LLM_PROVIDER` + selector en la UI. Autodetecta si vacío. Degrada a resumen automático si el proveedor no está disponible.
- **Herramientas** `lib/ai/tools.ts`: lectura (overview, ingresos, agenda, citas, barberos, clientes, waitlist), **conversaciones** (list/get WhatsApp), y **ACCIONES** (create_booking, cancel_booking+recuperación, reschedule_booking) marcadas `mutates` y gateadas a owner/admin. Acciones registran auditoría y notifican por WhatsApp.
- **Voz**: entrada por micrófono en el asistente (Web Speech API, es-ES).
- Deps nuevas: `openai`.

## Kit de despliegue (listo, sin ejecutar) ✓
- `Dockerfile` (Next+Prisma postgres), `docker-compose.prod.yml` (caddy+web+db+ollama), `deploy/Caddyfile` (HTTPS auto para ruby1.recepzia.com), `prisma/schema.postgres.prisma`, `.env.production.example`, `scripts/create-user.ts`, `deploy/DEPLOY.md` (runbook + DNS + seguridad).
- `getShop()` es build-safe (default si no hay BD) para que la imagen compile sin Postgres.
- Server destino: 10.10.88.10 (user jgarcia — OJO el user lo escribió como "jgarcioa", confirmar), IP virtual 5.181.47.71, dominio ruby1.recepzia.com (DNS A `ruby1`→5.181.47.71 en Namecheap, pendiente que lo ponga Alberto).

## Pendiente para el montaje definitivo (checkpoint, requiere confirmación)
- DNS A record en Namecheap. OPENAI_API_KEY con saldo (o decidir Ollama-only). Specs del server (RAM/GPU) para elegir modelo Ollama. Confirmar usuario SSH y ejecutar deploy. **Rotar la contraseña SSH/sudo tras desplegar** (se pasó en texto plano en el chat) + pasar a clave SSH.
- Conectar el número de Meta (webhook a /api/wa/webhook).

## Accesos demo (solo semilla local; en producción las contraseñas se cambiaron)
admin@recepzia.com · dueno@klasse.com · jhon@klasse.com · said@klasse.com
