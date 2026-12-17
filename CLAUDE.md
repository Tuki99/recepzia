# Recepzia / Ruby

Recepcionista con IA para WhatsApp, con panel web y agenda, para negocios con citas. **Ruby** es la versión para barberías; el código ya admite 9 sectores (`lib/vertical.ts`). En producción: https://ruby.recepzia.com (panel) y https://recepzia.com (web comercial, otro repositorio). Hoy todos los clientes son de prueba.

Pila: Next.js 15 (App Router) · React 19 · Prisma 6 · Postgres 16 · Claude (Anthropic) · WhatsApp Cloud API de Meta · Docker en un servidor propio compartido.

## Reglas

- **Producción no se toca sin permiso explícito de Alberto**: `/srv/tenants/ruby`, los contenedores `ruby-*`, el crontab y `ruby-edge`. Nada de reiniciar, desplegar ni borrar por iniciativa propia.
- **Nunca** muestres, copies ni subas a git `.env*`, `~/.ruby-cron-secret`, `telegram.env`, volcados de BD ni datos de clientes. Los datos de prospectos viven en `~/recepzia-privado/`, fuera de git.
- No inventes. Lo que no puedas comprobar, márcalo **POR CONFIRMAR**.
- No subas nada a un remoto (GitHub) sin preguntar.
- El servidor es compartido (Solunet, orbit, chairos, polymarket…): no toques nada de otros proyectos. Al editar el crontab, conserva sus líneas.
- Toda la documentación y los mensajes de commit, en español. Commits como `Alberto <jaubcito@gmail.com>`.
- Al acabar una tarea, resume qué cambió y espera el visto bueno.

## Comandos

```bash
npm run setup        # local: Prisma + SQLite + semilla de demo
npm run dev          # http://localhost:3000
npm test             # vitest
npx tsc --noEmit     # tipos
bash scripts/deploy.sh     # despliegue (HOY solo desde ~/ruby-dev; ver docs/DECISIONES.md D-07)
bash scripts/backup-db.sh  # copia cifrada manual
bash scripts/restore-db.sh <copia.dump.gpg>   # ensayo de restauración (necesita la clave privada)
```

Cambios de esquema: SQL en `prisma/changes/` (nunca `prisma db push` en producción).

## Mapa del código

| Ruta | Qué hay |
|---|---|
| `app/dashboard/*` | Panel del negocio (dueño y profesionales) |
| `app/admin/*` | Panel de Recepzia: negocios, usuarios, leads, sistema, seguridad |
| `app/api/wa/webhook` | Entrada de WhatsApp (firma de Meta) |
| `app/api/cron` | Tareas cada 5 min (recordatorios, lista de espera, resúmenes, salud) |
| `lib/bot/` | Bot de WhatsApp: motor de reglas + agente IA con tope diario |
| `lib/ai/` | Asistente del panel y capa de IA conmutable |
| `lib/tenant-db.ts` | Aislamiento por negocio en una única BD |
| `lib/vertical.ts` | Vocabulario por sector |

## Documentación

- [docs/ESTADO.md](docs/ESTADO.md): qué funciona, qué falla y qué está pendiente
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): piezas, flujos y diagramas
- [docs/OPERACIONES.md](docs/OPERACIONES.md): desplegar, copias, restaurar, incidencias
- [docs/DECISIONES.md](docs/DECISIONES.md): registro de decisiones
- [docs/NEGOCIO.md](docs/NEGOCIO.md): oferta, precios, clientes, objetivos
- [docs/CAPTACION.md](docs/CAPTACION.md): canales de captación, límites legales (LSSI, Meta), Muse y propuesta para 3 meses
- [docs/CONTENIDO-INSTAGRAM.md](docs/CONTENIDO-INSTAGRAM.md): sistema de contenido para Instagram (Flow, HyperFrames, Postiz) y cómo conectar la cuenta
- [docs/META-WHATSAPP.md](docs/META-WHATSAPP.md): crear la cuenta de Meta y conectar WhatsApp paso a paso
- [docs/legal/](docs/legal/): borradores RGPD (encargo, subencargados, registro), aviso de IA, condiciones de Meta y facturación (VERI*FACTU). Sin revisar por asesor
- [docs/MARCA.md](docs/MARCA.md): logo, colores, tipografías, tono y componentes (recursos en `docs/marca/`)
- [docs/externos/](docs/externos/): guía de alta, manual del panel, FAQ y contradicciones entre la web y el producto
- [docs/PRECIOS-COMPETENCIA.md](docs/PRECIOS-COMPETENCIA.md) y [docs/HERRAMIENTAS.md](docs/HERRAMIENTAS.md): análisis de precios y de herramientas (17-dic-2026)
- Históricos (pueden estar desfasados): `_estado.md`, `README-OPERACION.md`, `deploy/DEPLOY.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`
