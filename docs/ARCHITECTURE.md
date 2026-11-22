# Arquitectura — Ruby

## Visión

Ruby es un producto **multi-instancia**: cada barbería corre en su propia instancia con su **base de datos aislada** (argumento RGPD de la landing). Por encima, el **orquestador** de Recepzia (rol admin) gestiona la flota.

```
┌─────────────────────────────────────────────┐
│  Orquestador Recepzia (admin)                │
│  /admin · flota de tenants · estado sistema  │
└───────────────┬─────────────────────────────┘
                │ gestiona (alta/estado/MRR)
   ┌────────────┼────────────┬───────────────┐
   ▼            ▼            ▼               ▼
 Klasse      Fade Room    Old Town   …    (instancias Docker)
 BD propia   BD propia    BD propia        cada una con su Ruby
```

## Capas

| Capa | Tecnología |
|------|-----------|
| Frontend + API | Next.js 15 (App Router, React Server Components) |
| Estilos | Sistema CSS propio (`ruby.css`) — dark, rubí + champán, Instrument Serif |
| Auth | Propia: `jose` (JWT en cookie httpOnly) + `bcryptjs` |
| Datos | Prisma · SQLite (dev) / PostgreSQL (prod) |
| Bot WhatsApp | Meta Cloud API · webhook con firma HMAC timing-safe |
| NLU | Reglas + Claude (Haiku) opcional con degradación |

## Modelo de datos

- **Shop** — configuración de la barbería (branding, horario, toggles). Singleton por instancia.
- **User** — usuarios del panel (`admin` / `owner` / `barber`), enlazado a `Barber` si es barbero.
- **Barber** — barberos (color, comisión, rating, horario).
- **Service** — servicios (duración, precio). N:M con Barber vía **BarberService**.
- **Schedule** / **ScheduleException** — horario semanal por barbero y excepciones.
- **Client** — clientes; incluye `preferredBarberId` (**afinidad**, clave del killer feature).
- **Booking** — citas (`pending→confirmed→completed/cancelled/no_show`), `fromWaitlist`, `source`.
- **Waitlist** — lista de espera con barbero preferido y ventana deseada.
- **WaConversation** / **WaMessage** — máquina de estados del bot + historial.
- **AuditLog** — actividad (Ruby y usuarios).
- **Tenant** — flota de barberías para el orquestador.

## El bot (máquina de estados)

`lib/bot/engine.ts` procesa cada mensaje entrante:

```
recordIncoming → detectIntent (reglas → Claude si hay clave)
  ├─ ¿oferta de hueco pendiente + "sí"? → acceptWaitlistOffer
  ├─ enrutado por estado del flujo (BOOK_SERVICE → BOOK_BARBER → BOOK_SLOT → BOOK_NAME)
  └─ desde IDLE: book / my_appointments / cancel / info / human / greet
```

El estado se persiste en `WaConversation.state` + `context` (JSON). Las respuestas se envían vía `lib/wa/send.ts`, que persiste en BD (lo ve el simulador y Conversaciones) y, en producción con credenciales, envía a Meta.

## Recuperación de huecos (killer feature)

`lib/waitlist.ts → recoverGapForBooking(bookingId)`:

1. Carga la cita cancelada (barbero, servicio, hora).
2. Busca en la lista de espera candidatos cuya ventana cubra el hueco y que **prefieran ese barbero** (o sean flexibles).
3. Ordena por **afinidad exacta de barbero** > prioridad > antigüedad.
4. Marca `offered`, envía la oferta por WhatsApp y registra en auditoría.
5. Si el cliente responde "sí" → `acceptWaitlistOffer` crea la cita (`fromWaitlist=true`).

## Roles y permisos

`lib/rbac.ts` (`requireRole`, `can`) + `middleware.ts` (gate de `/dashboard` y `/admin`). El barbero ve "Mi día" y su agenda; el propietario gestiona todo el negocio; el admin ve la flota. La vista de ingresos del barbero es **configurable por tenant** (`Shop.barberSeesRevenue`).

## Producción (pendiente)

- Cambiar provider de Prisma a `postgresql`.
- Cola (BullMQ/Redis) para recordatorios 24h/2h y tareas diarias.
- Despliegue por instancia (Docker Compose) bajo el orquestador.
- `ANTHROPIC_API_KEY` de la Anthropic Console (no suscripción).
