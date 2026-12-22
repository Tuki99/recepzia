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

## Fase 0. Preparación (no toca producción): HECHA el 19-dic-2026

- La clave pública nueva ya estaba igual en `main`. El `Caddyfile` del 18-dic, que estaba sin commit en producción, está ahora en `main` (`cd2b971`), tal cual corre hoy.
- `planes-cupos`, con sectores dentro, está unida en `main` (`a904768`, subido a GitHub).
- `scripts/deploy.sh`: `DEV` por defecto es `~/recepzia`. El paso 5 ya hacía `fetch` y `merge --ff-only` desde `$DEV`, así que sirve tal cual.
- Arreglado el fallo de «Fin de la prueba»: guardar la ficha sin cambiar la fecha ya no la mueve ni reinicia el aviso. Tiene test.
- `.dockerignore`: `contenido/` (550 MB), `web/`, `docs/` y `brand/` quedan fuera de la imagen.
- `tsc` sin errores, **475 de 475 tests** y `next build` bien, en el worktree de `planes-cupos`, idéntico a `main`.
- **Rotación de claves:** comprobada leyendo el código. `lib/crypto.ts` solo separa la derivación de la clave y añade funciones con clave explícita. El algoritmo, la derivación y el formato son los mismos, así que descifra igual los secretos que ya existen.
- `npm ci` hecho en `~/recepzia`: `deploy.sh` pasa allí `tsc` y los tests.
- **El bloque de sectores no se ha puesto aún en el `Caddyfile`:** así, si Caddy se reinicia antes de crear los DNS, no intenta pedir certificados de hosts que no existen. Se pone en la Fase 3 con un commit.

## Fase 1. Copias antes de tocar nada

**HECHA el 22-dic-2026, 12:33.** Copia cifrada `ruby-20261222-123309.dump.gpg` (384 KB); carpeta en `~/prod-ruby-antes-d07-20261222.tgz` (6,6 MB, permisos 600); imagen en marcha guardada como `ruby-web:antes-d07` (`30d4bac591cc`, la de `8b2b293`).

```bash
bash /srv/tenants/ruby/scripts/backup-db.sh                  # copia cifrada de la BD
ls -lt /srv/tenants/ruby/.backups | head -3                  # comprobar que es de ahora
tar czf ~/prod-ruby-antes-d07-$(date +%Y%m%d-%H%M).tgz -C /srv/tenants ruby --exclude=ruby/.backups   # carpeta de producción, incluido .git y .env
docker tag ruby-web:latest ruby-web:antes-d07                # imagen en marcha, para volver atrás
```

> El `.tgz` contiene el `.env` de producción: se queda en el servidor, con permisos 600, y no se copia a ningún otro sitio.

## Fase 2. Cambiar el historial de producción (ventana de 10 minutos, la app sigue en marcha)

**HECHA el 22-dic-2026, 12:33.** `/srv/tenants/ruby` está en `main` de `~/recepzia` (`ebd09ed`); el historial antiguo, en la rama `historial-antiguo` (`8b2b293`); los dos cambios sin commit, en `git stash` (son idénticos a los de `main`). Los 21 archivos que el historial nuevo no versiona (prospectos, scripts de importación, copias `.bak`) se han devuelto al disco y quedan ignorados por git. Comprobado: no falta ningún archivo respecto a la copia, la app responde (`/api/health` ok, `ruby.recepzia.com` y `recepzia.com` 200), el cron sigue procesando y los archivos operativos (`docker-compose.host.yml`, `Dockerfile`, `backup-db.sh`, `refresh-demo.cjs`, `Caddyfile`, clave de copias) son idénticos a los de antes. No se ha reiniciado nada.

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
2. **Caddy**: en `~/recepzia`, sustituir en `edge/Caddyfile` el bloque `ruby.recepzia.com { … }` por el de `edge/sectores.caddy`. Commit y `git -C /srv/tenants/ruby pull --ff-only ~/recepzia main`. Después:
   ```bash
   docker exec ruby-edge caddy validate --config /etc/caddy/Caddyfile
   docker exec ruby-edge caddy reload --config /etc/caddy/Caddyfile
   ```
   Mirar el registro: un certificado por host, 13 en total, por debajo del límite de 50 por semana de Let's Encrypt.

## Fase 4. Desplegar la app

```bash
cd ~/recepzia
git status                                        # limpio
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

