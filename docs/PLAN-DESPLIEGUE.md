# Plan de despliegue: producción pasa a desplegarse desde `~/recepzia`

Preparado el 19-dic-2026. **No se ha ejecutado nada.** Cada fase necesita el visto bueno expreso de Alberto antes de empezar. Decisión D-07: Alberto eligió la opción (b) el 19-dic-2026 («Sí, prepáralo»).

## Situación comprobada hoy (solo lectura)

| Pieza | Estado |
|---|---|
| `/srv/tenants/ruby` (producción) | Rama `main` en `8b2b293` (17-dic). **Dos cambios sin commit**: `deploy/recepzia-backup-pub.asc` (clave de copias nueva del 17-dic) y `edge/Caddyfile` (modificado el 18-dic a las 16:45: redirección de www, URLs limpias, 404, caché y cabeceras para la web) |
| `~/ruby-dev` | También en `8b2b293`. `scripts/deploy.sh` hace el build aquí y un *fast-forward* de producción desde aquí |
| `~/recepzia` `main` | Mismo código que `ruby-dev`, más la rotación de claves de cifrado (`lib/crypto.ts`, `lib/crypto-rotate.ts`, `scripts/rotate-encryption-key.ts` y su test), `CLAUDE.md`, `brand/` y `.github/`. Lo que solo tiene `ruby-dev` son volcados de prospectos (`scripts/leads-*.json`, `cmd_import_*.sh`) y copias `.bak`: se quedan fuera de git a propósito |
| Rama `planes-cupos` | Lleva unida `multisector-subdominios`. `tsc` limpio, 474 tests y build bien, probada en navegador con base de prueba. Incluye `edge/sectores.caddy` y el cambio de BD `prisma/changes/20261218-planes-cupos.sql` (compatible hacia atrás) |
| Contenedores | `ruby-web-1` (imagen `ruby-web:latest`), `ruby-db-1`, `ruby-edge` (Caddy, lee `/srv/tenants/ruby/edge/Caddyfile`) |

**Problema de fondo:** el historial de `~/recepzia` se reescribió, así que producción no puede hacer *fast-forward* desde él. Hay que cambiar el historial del repositorio de producción una vez, sin perder el antiguo.

## Fase 0. Preparación (no toca producción)

1. Llevar a `~/recepzia` `main` los dos cambios sin commit de producción: la clave pública nueva y el `Caddyfile` del 18-dic. Se copian con `cp` y se hace commit en `main`. Así `main` contiene lo que corre de verdad.
2. Unir el `Caddyfile` del 18-dic con `edge/sectores.caddy`: el bloque `ruby.recepzia.com` pasa a ser el de los 14 subdominios, y se mantiene lo de la web.
3. Unir `planes-cupos` en `main` y volver a pasar `tsc`, tests y build en `~/recepzia`.
4. Cambiar `scripts/deploy.sh`: `DEV` por defecto pasa a `~/recepzia`, y el paso 5 hace `fetch` y `merge --ff-only` desde `~/recepzia`. Lo demás no cambia: tests, imagen, cambios de BD, arranque, salud, vuelta atrás automática.
5. Arreglar el fallo visto de paso: al guardar la ficha de un negocio se reenvía siempre «Fin de la prueba». Es opcional, pero conviene antes de dar altas reales.

## Fase 1. Copias antes de tocar nada

```bash
bash /srv/tenants/ruby/scripts/backup-db.sh                  # copia cifrada de la BD
ls -lt /srv/tenants/ruby/.backups | head -3                  # comprobar que es de ahora
tar czf ~/prod-ruby-antes-d07-$(date +%Y%m%d-%H%M).tgz -C /srv/tenants ruby --exclude=ruby/.backups   # carpeta de producción, incluido .git y .env
docker tag ruby-web:latest ruby-web:antes-d07                # imagen en marcha, para volver atrás
```

> El `.tgz` contiene el `.env` de producción: se queda en el servidor, con permisos 600, y no se copia a ningún otro sitio.

## Fase 2. Cambiar el historial de producción (ventana de 10 minutos, la app sigue en marcha)

```bash
cd /srv/tenants/ruby
git branch historial-antiguo main                 # el historial antiguo se conserva
git stash push -m "cambios del 17 y 18-dic" deploy/recepzia-backup-pub.asc edge/Caddyfile   # ya están en ~/recepzia main
git fetch ~/recepzia main
git checkout -B main FETCH_HEAD                   # producción queda en el historial de ~/recepzia
git status                                        # solo deben quedar sin seguimiento los .env, .backups y similares
```

- Los archivos ignorados (`.env.production`, `.backups/`) no se tocan.
- `docker compose` no se reinicia en esta fase: la app sigue con la misma imagen.
- **Comprobación:** `git diff historial-antiguo --stat -- app lib prisma` solo debe enseñar la rotación de claves, planes y sectores.
- `~/ruby-dev` **no se borra**: se queda como archivo, con un `LEEME` que diga que ya no se usa.

## Fase 3. DNS y Caddy de los sectores

1. **DNS** (lo hace Alberto en su proveedor): 13 registros A nuevos (`gala`, `dana`, `pilar`, `lara`, `luna`, `bimba`, etc.; la lista exacta está en `lib/vertical.ts`, `ASSISTANT_NAMES`), con la misma IP que `ruby.recepzia.com`. Comprobar con `dig +short <nombre>.recepzia.com`.
2. **Caddy**:
   ```bash
   docker exec ruby-edge caddy validate --config /etc/caddy/Caddyfile
   docker exec ruby-edge caddy reload --config /etc/caddy/Caddyfile
   ```
   Mirar el registro: un certificado por host, 13 en total, por debajo del límite de 50 por semana de Let's Encrypt.

## Fase 4. Desplegar la app

```bash
cd ~/recepzia && git status                       # limpio
bash scripts/deploy.sh                            # tests → imagen → prisma/changes → arranque → salud → vuelta atrás si falla
curl -s http://172.17.0.1:3032/api/health         # "ok":true
```

Prueba a mano: entrar en `ruby.recepzia.com` con un negocio de prueba, abrir el login de 2 o 3 subdominios nuevos, ver «Tu plan» en Ajustes y `/admin/consumo`.

## Fase 5. Datos de los negocios

1. `scripts/planes-antiguos.ts` primero sin `--aplicar` (solo lista).
2. Con visto bueno, `--aplicar`.
3. En cada ficha del admin: revisar plan y precio, marcar «Fundador» o «Alta facturada» si toca.

Detalle en `docs/PLANES-DESPLIEGUE.md`, pasos 4 y 5.

## Vuelta atrás

| Si falla… | Qué hacer |
|---|---|
| El arranque (salud) | `deploy.sh` vuelve solo a `ruby-web:previous` |
| Algo después | `docker tag ruby-web:antes-d07 ruby-web:latest && docker compose -f /srv/tenants/ruby/docker-compose.host.yml up -d --no-build --no-deps web`. La BD no hace falta tocarla: los cambios son compatibles hacia atrás |
| El historial de git | `cd /srv/tenants/ruby && git checkout -B main historial-antiguo && git stash pop` |
| Caddy | Restaurar el `Caddyfile` desde el `.tgz` de la Fase 1 y hacer `caddy reload` |
| Todo | `.tgz` de la carpeta + copia cifrada de la BD |

## Riesgos y dudas

- **Rotación de claves en `lib/crypto.ts`**: va en `main` y no está en producción. Los tests la cubren, pero hay que comprobar en la vista previa que descifra los secretos que ya existen, cifrados con la clave actual. POR CONFIRMAR antes de la Fase 4.
- **`Caddyfile` del 18-dic**: no consta qué sesión lo cambió ni si ya se ha recargado (en las últimas 72 h hay 1 recarga en el registro). POR CONFIRMAR con `caddy adapt` frente a la configuración en marcha.
- **WhatsApp real** sigue sin Meta. El despliegue no lo cambia.
- **Copias fuera del servidor** (F1) siguen pendientes. El `.tgz` y la copia de la Fase 1 están en el mismo disco.
- Después de esto, opción (c) de D-07: que el servidor despliegue desde GitHub con `pull`. Queda para más adelante.

## Orden y tiempos estimados

| Fase | Quién | Tiempo | Toca producción |
|---|---|---|---|
| 0 | Claude | 1-2 h | No |
| 1 | Claude, con visto bueno | 5 min | Solo lectura y copias |
| 2 | Claude, con visto bueno | 10 min | Repositorio de git (no la app) |
| 3 | Alberto (DNS), Claude (Caddy) | 15 min + propagación | Caddy |
| 4 | Claude, con visto bueno | 10 min | App y BD |
| 5 | Claude y Alberto | 15 min | Datos de negocios |
