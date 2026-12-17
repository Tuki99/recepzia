# Ruby 💎

**Recepcionista de WhatsApp + CRM para barberías.** Una recepcionista de [Recepzia](https://recepzia.com).

Ruby atiende el WhatsApp de la barbería, agenda y reagenda citas, confirma el día antes y —su función estrella— **recupera automáticamente los huecos de las cancelaciones** ofreciéndolos al siguiente cliente de la lista de espera, respetando la afinidad cliente↔barbero.

---

## Qué hace

- **Bot de WhatsApp híbrido** — entiende lenguaje natural (reglas + Claude) y, si no hay clave de IA, degrada con elegancia a un flujo de botones. Agenda citas nuevas (capta clientes nuevos), las confirma, reagenda y cancela.
- **Recuperación de huecos** — cuando una cita se cancela, Ruby busca al mejor candidato de la lista de espera **por afinidad de barbero** y le ofrece el hueco. La diferencia frente a una agenda normal.
- **Dashboard por roles**:
  - **Admin (Recepzia)** — orquestador de toda la flota de barberías + estado del sistema.
  - **Propietario** — agenda, reservas, clientes, servicios, barberos, ingresos, métricas, actividad y ajustes.
  - **Barbero** — su día, reservas, clientes y WhatsApp (vista de ingresos configurable por tenant).
- **Simulador de WhatsApp** integrado para probar al bot en vivo sin conectar Meta.
- **Diseño tier-S** — sistema propio dark + rubí/champán, tipografía editorial (Instrument Serif), responsive (sidebar → tab inferior en móvil).

## Stack

Next.js 15 (App Router, RSC) · Prisma · SQLite (dev) / PostgreSQL (prod) · auth propia (JWT + bcrypt) · WhatsApp Cloud API de Meta · Claude (Haiku) para el NLU del bot.

## Arranque rápido (sin Docker)

```bash
npm install
npm run setup     # genera Prisma, crea la BD SQLite y siembra la demo
npm run dev       # http://localhost:3000
```

> `npm run db:reset` reinicia la BD y vuelve a sembrar.

### Accesos de demo (solo entorno local)

La semilla local (`npm run setup`) crea estos usuarios con la contraseña de `lib/seed-data.ts`. **Nunca en producción.**

| Rol | Email |
|-----|-------|
| Admin · orquestador | `admin@recepzia.com` |
| Propietario | `dueno@klasse.com` |
| Barbero (Jhon) | `jhon@klasse.com` |
| Barbero (Said) | `said@klasse.com` |

## El bot sin coste

El motor del bot funciona **sin clave de IA** (reglas). Para activar el modo conversacional con Claude, define `ANTHROPIC_API_KEY` en `.env`.

> **Producción:** usa una **API key de la Anthropic Console** (pago por uso), nunca una cuenta de suscripción. Con Haiku, el coste por conversación es de céntimos.

## Conectar WhatsApp real (Meta)

La configuración de WhatsApp es **100% por-tenant** (cada barbería con su propio número) — no hay
variables de entorno globales `WA_*`, el código nunca las lee.

1. Crea una app de WhatsApp Business en Meta y obtén el Phone Number ID, el Access Token y el App Secret.
2. Desde el panel del dueño, en `/dashboard/whatsapp`, introduce esos datos (quedan guardados en el
   `Tenant` de esa barbería en BD: `waPhoneNumberId`, `waAccessToken`, `waAppSecret`, `waVerifyToken`).
3. Configura el webhook en Meta apuntando a `https://tu-dominio/api/wa/webhook`, con el `waVerifyToken`
   de esa misma barbería.

El webhook ya valida la firma `X-Hub-Signature-256` (timing-safe) por tenant, e identifica la barbería
por el `phone_number_id` que llega en cada evento.

## Arquitectura

Cada barbería corre en su **propia instancia con base de datos aislada** (RGPD). El panel **orquestador** del admin gestiona la flota. Ver [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Estructura

```
ruby/
├── app/
│   ├── dashboard/        # panel del propietario/barbero
│   ├── admin/            # orquestador (solo admin)
│   ├── login/            # acceso
│   ├── api/sim/          # simulador del bot
│   └── api/wa/webhook/   # webhook de Meta
├── components/           # UI (sistema de diseño Ruby)
├── lib/
│   ├── bot/              # motor del bot (NLU + máquina de estados)
│   ├── booking/          # cálculo de huecos
│   ├── waitlist.ts       # recuperación de huecos (killer feature)
│   └── …
└── prisma/               # esquema + seed
```
