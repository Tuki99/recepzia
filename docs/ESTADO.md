# Estado de Recepzia / Ruby

Revisado el **17-dic-2026** contra el servidor real (solo lectura, salvo lo indicado en «Cambios hechos hoy»). Lo no comprobado va marcado **POR CONFIRMAR**.

## Resumen

El producto funciona en producción con 5 negocios de prueba y ningún cliente de pago. Lo técnico está sano: tipos sin errores, 423 de 423 tests correctos, salud 200 y cron funcionando. Lo que falta para vender es sobre todo **operativo y comercial**: cuenta de Meta, copias fuera del servidor, precios, repositorio remoto y rotar las claves.

## Qué funciona (comprobado)

| Área | Evidencia |
|---|---|
| Panel en `https://ruby.recepzia.com` | `/api/health` responde 200 desde Internet |
| Web `https://recepzia.com` | Responde 200 (sirve `ruby-edge` desde `/srv/tenants/recepzia`) |
| Código | `tsc` sin errores; **60 archivos y 423 tests correctos** (`~/ruby-dev`, commit desplegado) |
| Versión desplegada | Imagen `ruby-web:50c52d1` = último commit de producción; existe `ruby-web:previous` para volver atrás |
| Cron cada 5 min | Procesa 3 negocios por pasada: recordatorios, lista de espera, resúmenes, cierre de citas pasadas, reseñas, avisos de prueba y salud |
| Copias diarias 04:30 | `pg_dump` cifrado con GPG, 14 días de retención. **Con la clave nueva, la restauración se probó el 17-dic: las 18 tablas cuadran** |
| Aislamiento entre negocios | `lib/tenant-db.ts` fuerza `tenantId` en 11 modelos; hay tests de límites de acceso |
| Seguridad del panel | Bloqueo por intentos, 2FA (TOTP) para admin, revocación de sesiones, secretos por negocio cifrados (AES-256-GCM) |
| Multisector | 9 sectores en `lib/vertical.ts`: barbería, peluquería, estética, dental, fisio, tatuaje, taller, clínica y otro |
| IA | Bot de WhatsApp con Claude y degradación a reglas; tope diario por negocio; asistente del panel con acciones que requieren confirmación |

## Qué falla o está mal (comprobado)

| # | Problema | Impacto | Dónde |
|---|---|---|---|
| F1 | **Copias solo en el mismo disco** que la BD | Si se pierde el disco o la VM, se pierde todo | `.backups/` y `~/ruby-offsite` están en `sda` |
| F2 | **WhatsApp real sin conectar**: no hay acceso a Meta Business | El bot solo funciona en el simulador | Hay que crear una cuenta de Meta nueva |
| F3 | **7 secretos sin rotar** desde junio/julio (BD, AUTH, SMTP, CRON, tokens WA residuales) y 5 copias `.env.production.bak*` | Exposición si alguno se filtró en chats o copias | `/srv/tenants/ruby` |
| F4 | **Código sin repositorio remoto** | Si cae el servidor, se pierde el código | Solo git local |
| F5 | **Despliegue atado a `~/ruby-dev`**, cuyo historial ya no coincide con `~/recepzia` (se reescribió) | No se puede desplegar desde `~/recepzia` hasta decidirlo | `scripts/deploy.sh` (ver DECISIONES D-07) |
| F6 | Documentación antigua **contradictoria**: `README-OPERACION.md` manda usar los dos `-f`; `DEPLOY.md` y `deploy.sh` usan solo `docker-compose.host.yml`; `DEPLOY.md` dice que la imagen aplica `prisma db push` al arrancar, pero el `Dockerfile` ya no lo hace | Riesgo de arrancar la BD con el compose equivocado | Sustituida por `docs/OPERACIONES.md` |
| F7 | Basura que ocupa y confunde: volumen huérfano `ruby_pgdata` (50 MB), contenedor `ruby-caddy-1` nunca arrancado, `docker-compose.prod.yml`, copias de código sueltas, volcado SQL **en claro** del 17-jun en `~/` | Confusión y datos sin cifrar | Ver inventario de la Fase 1 (sección 11) |
| F8 | El asistente del panel usa un modelo 10 veces más caro que el bot, y los precios de IA en Ajustes están vacíos (según `docs/COSTES.md`, 26-nov) | Coste y métricas de gasto incompletas | POR CONFIRMAR si sigue igual |
| F9 | La web vende cosas que no existen o que no cuadran: Ruby Pro con llamadas, «24/7» sin cupo, precios de sectores «muy pronto», sin prueba gratis ni aviso de IA/RGPD | Riesgo comercial y legal | Lista completa en la documentación externa (Fase 4) |
| F10 | Puerto **8000** (polymarket, otro proyecto) abierto en la LAN | Fuera del ámbito de Recepzia | Avisar al dueño de ese proyecto |

## Pendiente (por prioridad)

1. **Copias fuera del servidor**: hace falta el PC o servidor de copias que aportará Alberto. Después, automatizar y probar la restauración cada mes.
2. **Rotar secretos** de `.env.production` y de la BD (claves de IA y SMTP guardadas en Ajustes), y borrar los `.bak`. Con ventana de mantenimiento y visto bueno.
3. **Resolver el flujo de despliegue** (D-07) y subir `~/recepzia` a un repositorio privado de GitHub.
4. **Meta**: cuenta nueva, número, plantillas (`docs/PLANTILLAS-META.md`), webhook y prueba de principio a fin.
5. **Precios y web**: decidir tarifas (análisis en `PRECIOS-COMPETENCIA.md`) y corregir las promesas de la web.
6. **Limpieza** (Fase 7) según el inventario.
7. Puntos abiertos del ROADMAP: B5 rendimiento, A6 limpieza de datos, E4 página con vídeo y oferta.

## Cambios hechos el 17-dic-2026

- Parado el `next dev` zombi del puerto 3005 (`~/ruby-test`, carpeta ya borrada).
- Clave de copias nueva (`22AD95B6…E0E2D8`) en `deploy/recepzia-backup-pub.asc`; la anterior, renombrada a `.old-DE2DAC4D-20261217`. **Este cambio está sin commit en el repo de producción.**
- Copia manual y prueba de restauración en un Postgres temporal (ya eliminado).
- Creado `~/recepzia` (esta copia) y `~/recepzia-privado/leads`.

## Dudas abiertas (POR CONFIRMAR)

- Si se llega a los puertos 22, 3005 u 8000 desde Internet (UFW no es legible sin `sudo`; desde la LAN de Alberto, la IP pública no respondía en 3005 ni 8000).
- Qué hace `~/mk-session-prod.mjs`.
- Si hay snapshots del hipervisor: Alberto cree que no.
- Si los avisos por Telegram y email llegan de verdad: `TELEGRAM_*` y `ALERT_EMAIL` se configuran en Ajustes o en el entorno.
