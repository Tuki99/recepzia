# Arquitectura de Recepzia / Ruby

Estado real a **17-dic-2026**. Sustituye a `docs/ARCHITECTURE.md` (13-jun), que describía una instancia por barbería que nunca se montó.

## 1. Visión general

Una sola aplicación **multi-negocio**: un único contenedor web y **una única base de datos**, con aislamiento lógico por `tenantId` (`lib/tenant-db.ts`). Cada negocio tiene su panel, su configuración de WhatsApp (cifrada en BD) y su sector (`lib/vertical.ts`). Por encima, el panel `/admin` de Recepzia gestiona los negocios, los usuarios, los leads y el sistema.

```mermaid
flowchart LR
  subgraph Internet
    C[Cliente final<br/>WhatsApp]
    D[Dueño / profesional<br/>navegador o móvil]
    A[Alberto<br/>admin]
    META[Meta<br/>WhatsApp Cloud API]
    ANT[Anthropic<br/>Claude]
    TG[Telegram]
    SMTP[mail.solunet.es<br/>SMTP]
  end
  subgraph VM["Servidor iaberta.solunet.es (10.10.88.10) · IP pública 5.181.47.71"]
    EDGE[ruby-edge<br/>Caddy :80/:443]
    WEB[ruby-web-1<br/>Next.js :3030<br/>publicado en 172.17.0.1:3032]
    DB[(ruby-db-1<br/>Postgres 16<br/>vol. ruby_ruby_pgdata)]
    STATIC[/srv/tenants/recepzia<br/>web estática/]
    CRON[crontab jgarcia<br/>*/5 min y 04:30]
    BK[/.backups<br/>*.dump.gpg/]
  end
  C <--> META
  META -- webhook --> EDGE
  D --> EDGE
  A --> EDGE
  EDGE -- ruby.recepzia.com --> WEB
  EDGE -- recepzia.com --> STATIC
  WEB <--> DB
  WEB -- enviar mensajes --> META
  WEB --> ANT
  WEB --> TG
  WEB --> SMTP
  CRON -- POST /api/cron --> WEB
  CRON -- backup-db.sh --> DB
  CRON --> BK
```

El servidor es **compartido** con otros proyectos (Solunet, orbit, chairos, demo, citaly, polymarket). `ruby-edge` es el único proxy público del host, pero hoy solo publica estos dos dominios.

## 2. Piezas

| Pieza | Tecnología | Dónde |
|---|---|---|
| Web + API | Next.js 15 (App Router, Server Actions), React 19 | `app/`, `components/` |
| Datos | Prisma 6. Postgres en producción (`prisma/schema.postgres.prisma`), SQLite en local (`prisma/schema.prisma`) | `prisma/` |
| Cambios de esquema | SQL versionado, aplicado por `deploy.sh` y registrado en `_SchemaChange` | `prisma/changes/` |
| Autenticación | JWT (`jose`) en cookie httpOnly, `bcryptjs`, bloqueo por intentos, TOTP, `tokenVersion` para revocar | `lib/auth.ts`, `lib/jwt.ts`, `lib/totp.ts` |
| Permisos | Roles `admin` > `owner` > `barber` | `lib/rbac.ts`, `middleware.ts` |
| Secretos en BD | AES-256-GCM con `ENCRYPTION_KEY` (tokens de Meta, claves de API) | `lib/crypto.ts` |
| Configuración | `SystemSetting` en BD, con el entorno como respaldo; se edita en `/admin/settings` | `lib/settings.ts` |
| IA | Capa conmutable Anthropic / OpenAI / Ollama, con caché de prompt; en producción, Anthropic | `lib/ai/llm.ts` |
| Bot de WhatsApp | Motor de reglas + agente IA con herramientas; si falla la IA o se alcanza el tope diario, sigue con reglas | `lib/bot/` |
| Asistente del panel | Agente con herramientas por negocio; **el modelo nunca ejecuta**: propone y el usuario confirma | `lib/ai/assistant.ts`, `lib/ai/actions.ts` |
| Avisos | Email (salud), Telegram (sistema y negocio), incidencias en `AuditLog` | `lib/health.ts`, `lib/telegram.ts`, `lib/incidents.ts` |

## 3. Flujo de un WhatsApp entrante

```mermaid
sequenceDiagram
  participant Cli as Cliente
  participant Meta as Meta Cloud API
  participant Hook as /api/wa/webhook
  participant Eng as lib/bot/engine
  participant AI as lib/bot/agent (Claude)
  participant DB as Postgres
  Cli->>Meta: mensaje
  Meta->>Hook: POST (x-hub-signature-256)
  Hook->>DB: Tenant por waPhoneNumberId
  Hook->>Hook: verifica la firma con el waAppSecret del negocio
  Hook->>Eng: handleIncomingMessage(tenant, teléfono, texto)
  Eng->>DB: registra mensaje, conversación y ficha
  alt IA activa y bajo el tope diario
    Eng->>AI: tryAgentTurn (herramientas limitadas a ese cliente)
    AI-->>Eng: respuesta o null
  end
  Eng->>Eng: si es null, sigue por reglas (menú, reservar, cancelar…)
  Eng->>Meta: sendWa (formato WhatsApp)
  Eng->>DB: guarda la respuesta y la auditoría
  Meta->>Cli: respuesta
```

Los audios y archivos van por `lib/bot/media.ts`; la transcripción necesita OpenAI, que hoy no está conectado.

## 4. Tareas periódicas (`/api/cron`, cada 5 min)

```mermaid
flowchart TD
  CRON[crontab: curl POST /api/cron<br/>cabecera x-cron-secret] --> RUN[runCronOnce]
  RUN --> T{por cada negocio}
  T --> W[caducar y reofrecer huecos de la lista de espera]
  T --> DG[resumen diario al dueño]
  T --> WK[informe semanal]
  T --> RM[recordatorios 24 h / 2 h]
  T --> CL[cerrar citas pasadas]
  T --> RV[petición de reseña en Google]
  RUN --> TR[avisos de fin de prueba]
  RUN --> HC[salud: disco, copias, cron, errores → email/Telegram]
```

Otros trabajos del crontab: la copia a las 04:30 (`scripts/backup-db.sh`), el recorte semanal del log y el refresco de la demo los lunes (`scripts/refresh-demo.cjs` con `docker exec`).

## 5. Modelo de datos (simplificado)

```mermaid
erDiagram
  Tenant ||--o{ User : tiene
  Tenant ||--o{ Barber : "profesionales"
  Tenant ||--o{ Service : ofrece
  Tenant ||--o{ Client : atiende
  Tenant ||--o{ Booking : agenda
  Tenant ||--o{ Waitlist : espera
  Tenant ||--o{ WaConversation : chatea
  Tenant ||--o{ AuditLog : registra
  Barber ||--o{ BarberService : hace
  Service ||--o{ BarberService : ""
  Barber ||--o{ Schedule : horario
  Barber ||--o{ ScheduleException : ausencias
  Client ||--o{ Booking : reserva
  WaConversation ||--o{ WaMessage : mensajes
  Lead ||--o{ Interaction : seguimiento
  Tenant ||--o{ BotDailyUsage : "consumo IA"
```

`Lead`, `Interaction` y `SystemSetting` pertenecen a Recepzia, no a un negocio. El modelo se llama `Barber` por historia, pero representa a cualquier profesional; las etiquetas salen de `lib/vertical.ts`.

## 6. Despliegue

```mermaid
flowchart LR
  DEV[~/ruby-dev<br/>commit limpio] --> T[tsc + vitest]
  T --> IMG[docker build<br/>ruby-web:commit]
  IMG --> SQL[prisma/changes/*.sql<br/>no aplicados]
  SQL --> TAG[latest → previous<br/>nueva → latest]
  TAG --> MERGE[ff-merge en /srv/tenants/ruby]
  MERGE --> UP[compose host.yml up web]
  UP --> H{¿salud OK en 60 s?}
  H -- sí --> CLEAN[limpieza de imágenes]
  H -- no --> RB[vuelta atrás automática a previous]
```

Detalle y comandos en [OPERACIONES.md](OPERACIONES.md). Hoy solo funciona desde `~/ruby-dev` (decisión pendiente D-07).

## 7. Seguridad: resumen

- Público solo 80/443 (Caddy) y 22 (SSH). La app escucha en el puente de Docker y la BD no se publica.
- Webhook de Meta con firma HMAC por negocio. Cron protegido con secreto en cabecera. Webhook de Telegram con secreto.
- Limitación de intentos en memoria (vale para un solo contenedor).
- Copias cifradas con clave pública; la privada está solo en el PC de Alberto, en KeePass.
