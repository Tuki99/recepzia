> **Despliegue actual (nov-2026):** desde `~/ruby-dev`, `bash scripts/deploy.sh`.
> Hace tests, imagen, cambios de BD (`prisma/changes/`), arranque, salud y vuelta
> atrás automática. Lo de abajo es histórico: la imagen ya NO aplica `prisma db push`
> al arrancar; los cambios de esquema van como SQL en `prisma/changes/`.

# Desplegar y operar Ruby en producción — `ruby.recepzia.com`

> Este documento describe el sistema **tal como está montado hoy** (auditado contra el servidor real
> el 12‑jul‑2026), no un plan de instalación desde cero. El montaje inicial ocurrió de forma distinta
> a como se había planeado originalmente (dominio, ruta y mecanismo de despliegue cambiaron por el
> camino) — lo de abajo es lo que realmente hay que saber para desplegar cambios y operar el sistema.

## Arquitectura real

```
Internet ──> 5.181.47.71 (IP virtual) ──> 10.10.88.10 (iaberta.solunet.es)
                                              │
                                              │ Docker (host COMPARTIDO con otros proyectos:
                                              │ orbit, chairos, solunet, demo, polymarket-lp)
                                              │
                                              ├─ ruby-edge   Caddy COMPARTIDO (:80/:443), sirve
                                              │              TODOS los dominios del host, no solo Ruby
                                              ├─ ruby-web-1  Next.js, imagen ruby-web:latest,
                                              │              publicada en 172.17.0.1:3032 → 3030
                                              └─ ruby-db-1   Postgres 16-alpine
```

- **No hay Ollama en producción.** El asistente del dashboard usa OpenAI o Anthropic (cloud),
  conmutable con `LLM_PROVIDER`. La idea de correr un modelo local se descartó.
- **No hay contenedor Caddy propio de Ruby.** El HTTPS lo sirve `ruby-edge`, un Caddy compartido con
  el resto de proyectos del servidor. Publicar Ruby fue añadir un bloque a *ese* Caddyfile, no levantar
  un `caddy` en el compose de Ruby.
- El código vive directamente en el servidor, en **`/srv/tenants/ruby`** — es un repo git normal (no
  bare), ya en la rama `master`. No hay `/srv/ruby/`.
- El dominio público real y verificado es **`ruby.recepzia.com`** (confirmado en el Caddyfile
  compartido). `ruby1.recepzia.com` fue el nombre usado durante el montaje inicial mientras
  `ruby.recepzia.com` tenía problemas de DNS/certificado; ya no se usa.
- DNS (`ruby.recepzia.com → 5.181.47.71`, Namecheap) ya está configurado y verificado — no es un
  paso pendiente.

## Cómo se despliega un cambio de código (flujo real)

**No es rsync.** El flujo real es git, en dos saltos: `/srv/tenants/ruby` tiene la rama `master` con
el working tree activo, y por defecto Git rechaza un `push` directo contra la rama actualmente
registrada en un repo no-bare (no hay hook ni `receive.denyCurrentBranch=updateInstead` configurado
para evitarlo). En la práctica se empuja una rama de feature y se fusiona *en el propio servidor*:

1. En tu copia local, commitea en una rama de feature (`hardening/fase-x`, `agenda/fase-y`…).
2. `git push origin <rama>` — el remoto `origin` de esa copia apunta a
   `ssh://jgarcia@10.10.88.10/srv/tenants/ruby`. Necesitas la clave de despliegue (ver más abajo);
   configúrala con `git config core.sshCommand "ssh -i ~/.ssh/ruby_deploy_key -o BatchMode=yes"` en
   esa copia local si no está ya.
3. Por SSH en el servidor, dentro de `/srv/tenants/ruby`:
   ```bash
   git checkout master
   git merge <rama> --ff-only     # el historial real siempre ha sido fast-forward
   ```
4. Reconstruye solo el contenedor `web`:
   ```bash
   docker compose -f docker-compose.host.yml up -d --build web
   ```
   El propio `CMD` de la imagen aplica `prisma db push` (contra `prisma/schema.postgres.prisma`) y
   los constraints SQL que Prisma no modela (el `EXCLUDE` anti doble-reserva) **al arrancar**, antes
   de levantar Next — no hace falta migración manual para cambios de esquema aditivos.
5. Verifica:
   ```bash
   docker compose -f docker-compose.host.yml logs --tail=50 web
   curl -o /dev/null -s -w "%{http_code}\n" http://172.17.0.1:3032/login   # 200 esperado
   ```

## Acceso SSH

- Host: `10.10.88.10` (`iaberta.solunet.es`), usuario `jgarcia`.
- Clave vigente: **`~/.ssh/ruby_deploy_key`** (ed25519, sin passphrase, comentario
  `claude-code-ruby-deploy`). Una clave anterior (`recepzia_recon`) dejó de autenticar en algún punto;
  si esta también deja de funcionar, no hay atajo — hay que pedirle a Alberto que añada una línea
  nueva a `~/.ssh/authorized_keys` desde una sesión ya autenticada por contraseña. Es revocable en
  cualquier momento borrando esa línea (termina en `claude-code-ruby-deploy`).
- Conexión directa: `ssh -i ~/.ssh/ruby_deploy_key jgarcia@10.10.88.10`.

## Los dos `docker-compose*.yml` — usar SIEMPRE `docker-compose.host.yml`

`/srv/tenants/ruby` tiene dos ficheros compose y **solo uno es real**:

| | `docker-compose.host.yml` | `docker-compose.prod.yml` |
|---|---|---|
| Estado | **el que corre en producción hoy** | nunca desplegado — plan descartado por el camino |
| Caddy | ninguno (usa `ruby-edge`, el compartido del host) | levanta su propio contenedor Caddy |
| Ollama | no | sí (`ollama/ollama`) |
| Volumen Postgres | `ruby_pgdata` → con el prefijo del proyecto compose se resuelve a `ruby_ruby_pgdata` | `pgdata`, sin prefijo |
| Puerto publicado | `172.17.0.1:3032 → 3030` | ninguno propio (dependía de su Caddy) |

Si se ejecuta por error `docker compose -f docker-compose.prod.yml up`, Docker crea un volumen
Postgres **nuevo y vacío** llamado `ruby_pgdata` — mismo nombre de fichero, identidad distinta al
volumen real `ruby_ruby_pgdata`. Ya pasó una vez (12‑jul‑2026); se detectó antes de perder datos
porque Docker no borra el volumen antiguo al crear uno nuevo. Si vuelve a pasar:
```bash
docker compose -f docker-compose.host.yml down
docker compose -f docker-compose.host.yml up -d
```
y comprobar con `docker volume ls` que sigues sobre `ruby_ruby_pgdata`, no sobre el `ruby_pgdata`
recién creado (que se puede borrar si está vacío).

## Secretos (`.env.production`)

Ya existe en el servidor, en `/srv/tenants/ruby/.env.production`, modo 600. No se sube a git.
Variables que el código realmente lee:

- `POSTGRES_PASSWORD`, `AUTH_SECRET` — obligatorias.
- `LLM_PROVIDER` (`openai` | `ollama` | `anthropic`) + `OPENAI_API_KEY`/`OPENAI_MODEL`,
  `ANTHROPIC_API_KEY`/`RUBY_BOT_MODEL` — asistente del dashboard y NLU del bot. (`ollama` como
  proveedor existe en el código pero **no hay contenedor Ollama en este stack** — no lo selecciones
  a menos que se despliegue uno.)
- `CRON_SECRET` — protege `POST /api/cron` (ver más abajo).
- `SMTP_*` — si se usa envío de email (nodemailer).

El `.env.production` del servidor conserva `WA_VERIFY_TOKEN` / `WA_ACCESS_TOKEN` /
`WA_PHONE_NUMBER_ID` / `WA_APP_SECRET` **residuales de un diseño anterior**. El código actual nunca
los lee: la configuración de WhatsApp es 100% por-tenant (`Tenant.waAccessToken` /
`waPhoneNumberId` / `waAppSecret` / `waVerifyToken` en BD, rellenados desde `/dashboard/whatsapp`
por cada barbería). Se pueden dejar o borrar sin efecto — no hace falta rellenarlos para desplegar.

## Conectar WhatsApp de un tenant (Meta Cloud API)

100% desde el panel de esa barbería, no toca el servidor:

1. En `/dashboard/whatsapp` (con sesión de esa barbería), introduce Phone Number ID, Access Token,
   App Secret y el Verify Token — quedan en el `Tenant` de esa barbería en BD.
2. En Meta for Developers, configura el webhook de esa app en `https://ruby.recepzia.com/api/wa/webhook`,
   mismo Verify Token, suscrito al campo `messages`.
3. No hace falta reiniciar el contenedor — la config por-tenant se lee de BD en cada request.

## Cron (recordatorios + caducidad de ofertas de lista de espera)

Ya instalado y funcionando (`*/5 * * * *`, `POST http://localhost:3032/api/cron` con header
`x-cron-secret`). **El crontab de `jgarcia` es compartido con otro proyecto (`polymarket-lp`, varios
jobs con distintos intervalos) — cualquier edición debe preservar esas líneas.** Nunca reemplaces el
crontab entero (`crontab archivo` o `crontab <(echo ...)`); usa siempre el patrón
leer‑filtrar‑reescribir:
```bash
(crontab -l | grep -v '/api/cron'; echo '*/5 * * * * curl -fsS -X POST -H "x-cron-secret: $(cat /home/jgarcia/.ruby-cron-secret)" http://localhost:3032/api/cron >> /var/log/ruby-cron.log 2>&1') | crontab -
```
El secreto vive en `/home/jgarcia/.ruby-cron-secret` (chmod 600, root/jgarcia únicamente) — nunca
embebido literal en la línea de crontab, porque cualquier usuario local vería el argumento de `curl`
vía `ps aux`. Verificar en `/admin/system` → "Recordatorios" (última ejecución hace N min).

## Operación del día a día

```bash
# logs
docker compose -f docker-compose.host.yml logs -f web

# backup manual de la BD
docker compose -f docker-compose.host.yml exec db pg_dump -U ruby ruby > backup_$(date +%F).sql
# (además existe una rutina de backup cifrado off-server, ver el runbook de la Fase A de hardening)

# parar / arrancar
docker compose -f docker-compose.host.yml down
docker compose -f docker-compose.host.yml up -d

# crear/actualizar un usuario del panel (no crea un Tenant nuevo, solo un User)
docker compose -f docker-compose.host.yml exec web npx tsx scripts/create-user.ts \
  dueno@labarberia.com "ClaveSegura123" owner "Nombre del dueño"
```

## `deploy/run-deploy.sh` — para qué sirve y qué NO hacer con él

El script automatiza subir código por tar+ssh, rebuild y publicar el dominio en el Caddy compartido
(con backup + `validate` + rollback automático del Caddyfile). Antes de correrlo contra el prod real:

- Asume un alias `estudio-lab` en tu `~/.ssh/config` local apuntando a `10.10.88.10`/`jgarcia`. Si no
  lo tienes configurado, o lo añades primero o cambias `SERVER="estudio-lab"` por
  `jgarcia@10.10.88.10` en el script y pasas `-i ~/.ssh/ruby_deploy_key` a cada `ssh`.
- **Desde 2026-07-20 el default es `SEED=none` (seguro). `SEED=demo` SOLO para entornos de prueba** — ejecuta `prisma/seed.ts`, que crea/actualiza las barberías
  demo "Klasse Zaragoza" y "The Fade Room". Sobre una base con tenants reales esto casi nunca es lo
  que quieres — usa `SEED=none bash deploy/run-deploy.sh` para actualizaciones normales de código.
- El paso de publicar en el Caddy compartido ya se ejecutó una vez para dar de alta
  `ruby.recepzia.com`; en una actualización de código normal ese paso no tiene nada que hacer (detecta
  que el bloque ya existe y no toca el Caddyfile).
- Para actualizaciones rutinarias, el flujo git manual de la sección anterior (push de rama → merge
  en el servidor → rebuild de `web`) es más simple y no arriesga resembrar datos.

## Seguridad

- El acceso SSH ya no es por contraseña; es por clave (`ruby_deploy_key`), y es revocable
  independientemente de las demás.
- `AUTH_SECRET` y `POSTGRES_PASSWORD` en `.env.production` deben ser aleatorios y únicos — ya lo son
  en el servidor actual; solo hace falta regenerarlos si se sospecha una fuga.
- No subir `.env.production` ni `.env` a git (ya están en `.gitignore`/`.dockerignore`).

## Recuperar el acceso si se pierde el móvil (verificación en dos pasos)
Desde el servidor (sustituye el email):

    docker exec -i ruby-db-1 psql -U ruby -d ruby -c "UPDATE \"User\" SET \"totpEnabledAt\"=NULL, \"totpSecret\"='', \"totpLastStep\"=0 WHERE email='admin@recepzia.com';"

Después, vuelve a activarla en Admin → Seguridad con el móvil nuevo.
