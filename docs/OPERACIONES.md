# Operaciones de Recepzia / Ruby

Revisado el 17-dic-2026. Sustituye a las partes operativas de `README-OPERACION.md` y `deploy/DEPLOY.md`, que se contradicen en algunos puntos (ver ESTADO F6).

**Regla:** cualquier comando que cambie producción (desplegar, reiniciar, restaurar, editar el crontab o el Caddy) necesita el visto bueno de Alberto.

## 0. Datos básicos

| Qué | Valor |
|---|---|
| Servidor | `iaberta.solunet.es`, `10.10.88.10` (LAN), IP pública `5.181.47.71`, usuario `jgarcia` |
| Acceso | SSH por clave (`~/.ssh/authorized_keys` de `jgarcia`); `sudo` pide contraseña |
| Código en producción | `/srv/tenants/ruby` (rama `main`) |
| Copia de trabajo para despliegues | `~/ruby-dev` (de momento; ver D-07) |
| Copia organizada | `~/recepzia` (esta) |
| Contenedores | `ruby-web-1`, `ruby-db-1`, `ruby-edge` |
| Compose | **`docker-compose.host.yml`**: es el que usa `deploy.sh`. `ruby-db-1` se creó en julio con `prod.yml` + `host.yml` juntos. **Nunca** uses `docker-compose.prod.yml` solo, porque crearía una BD vacía (`ruby_pgdata`) |
| Volumen de datos | `ruby_ruby_pgdata` (¡no `ruby_pgdata`!) |
| Proxy | `ruby-edge`, Caddyfile en `/srv/tenants/ruby/edge/Caddyfile` |
| Logs | `docker logs ruby-web-1`, `~/logs/ruby/cron.log`, `~/logs/ruby/backup.log` |
| Panel de sistema | `https://ruby.recepzia.com/admin/system` |

## 1. Desplegar

Desde `~/ruby-dev`, con un commit limpio:

```bash
cd ~/ruby-dev
git status                 # debe estar limpio
bash scripts/deploy.sh     # tests → imagen → SQL → arranque → salud → vuelta atrás si falla
```

- Los cambios de esquema van como SQL en `prisma/changes/NNN-nombre.sql`. Tienen que ser **compatibles hacia atrás**, porque la vuelta atrás solo cambia la imagen, no la BD.
- `--no-tests` solo si ese commit ya pasó los tests.
- Vuelta atrás manual:
  ```bash
  docker tag ruby-web:previous ruby-web:latest
  docker compose -f /srv/tenants/ruby/docker-compose.host.yml up -d --no-build --no-deps web
  ```
- Comprobar: `curl -s http://172.17.0.1:3032/api/health` (debe contener `"ok":true`) y `/admin/system`.

⚠️ `~/recepzia` tiene el historial reescrito. `deploy.sh` hace un *fast-forward* de producción desde la copia de desarrollo, así que **no funcionará desde `~/recepzia`** hasta que se resuelva D-07.

## 2. Copias de seguridad

- **Automáticas** cada día a las 04:30 (`scripts/backup-db.sh`): `pg_dump -Fc`, cifrado con la clave pública `deploy/recepzia-backup-pub.asc`, en `/srv/tenants/ruby/.backups/`. Se guardan las 14 últimas.
- **Clave privada**: solo en el PC de Alberto (Gpg4win) y en KeePass (`Recepzia.kdbx`, entrada «Recepzia – clave copias BD», con 3 adjuntos). Huella `22AD95B68332B00DB439033EC632079047E0E2D8`.
- **Copia manual**: `bash /srv/tenants/ruby/scripts/backup-db.sh`.
- **Fuera del servidor**: PENDIENTE, a la espera del PC o servidor de copias.
- Las copias anteriores al **17-dic-2026 16:33** se cifraron con claves cuya parte privada no tiene nadie: **no se pueden restaurar**.

## 3. Restaurar

La clave privada **no** está en el servidor, así que se descifra en el PC y se manda por SSH.

**Ensayo** (BD temporal aparte; no toca producción). Desde PowerShell, en el PC de Alberto:

```powershell
# 1) arrancar un Postgres temporal en el servidor
ssh jgarcia@10.10.88.10 "docker run -d --name ruby-restore-test --rm -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=restore postgres:16-alpine"
# 2) traer la copia y restaurarla (pide la contraseña de la clave en una ventana)
scp jgarcia@10.10.88.10:/srv/tenants/ruby/.backups/<copia>.dump.gpg $env:TEMP\
cmd /c "gpg --decrypt %TEMP%\<copia>.dump.gpg | ssh jgarcia@10.10.88.10 docker exec -i ruby-restore-test pg_restore -U postgres -d restore --no-owner --no-privileges --exit-on-error"
# 3) comparar recuentos con producción y eliminar el temporal
ssh jgarcia@10.10.88.10 "docker stop ruby-restore-test"
Remove-Item $env:TEMP\<copia>.dump.gpg
```

(En PowerShell 5.1 la tubería binaria tiene que ir por `cmd /c`: la de PowerShell corrompe los datos.)

**Restauración real** (destructiva; solo con visto bueno y tras hacer una copia del estado actual):

```bash
bash scripts/backup-db.sh                                 # copia de lo que hay ahora
docker compose -f docker-compose.host.yml stop web
# descifrar en el PC → pg_restore -U ruby -d ruby --clean --if-exists (igual que arriba, contra ruby-db-1)
docker compose -f docker-compose.host.yml start web
curl -s http://172.17.0.1:3032/api/health
```

`scripts/restore-db.sh` hace lo mismo, pero necesita la clave privada importada **en el servidor**, lo que se decidió no hacer.

## 4. Incidencias

| Síntoma | Comprobar | Arreglo habitual |
|---|---|---|
| La web no carga | `docker ps` (¿`ruby-web-1`, `ruby-db-1` y `ruby-edge` están Up?); `docker logs --tail 50 ruby-web-1` | `docker compose -f /srv/tenants/ruby/docker-compose.host.yml up -d web` |
| 502 en `ruby.recepzia.com` | `curl http://172.17.0.1:3032/api/health` | Si la app no responde, ver arriba; si responde, revisar `ruby-edge` (`docker logs ruby-edge`) |
| El bot no contesta | `/admin/system` (último cron < 10 min); `docker logs ruby-web-1 \| grep -i webhook` | Token de Meta caducado o pago de Meta fallido: renovar en el panel del negocio → WhatsApp |
| El cron no corre | `tail ~/logs/ruby/cron.log`; `crontab -l` | Revisar `~/.ruby-cron-secret` y la línea `/api/cron` del crontab. **Editar sin borrar** las líneas de polymarket |
| Falla la copia | `tail ~/logs/ruby/backup.log`; `df -h /` | Espacio libre; que exista `deploy/recepzia-backup-pub.asc` |
| Disco lleno | `df -h /`; `docker system df` | `docker builder prune -f`, `docker image prune -f`. El disco tiene ~63 GB sin asignar al LV (ampliar necesita `sudo`) |
| BD «vacía» tras reiniciar | `docker inspect ruby-db-1` (montaje) | Si monta `ruby_pgdata` en vez de `ruby_ruby_pgdata`, se usó el compose equivocado: parar y volver a levantar con `host.yml` |
| Admin sin 2FA (móvil perdido) | — | `deploy/DEPLOY.md`, sección final (UPDATE en `User`) |
| IA sin saldo | `/admin/system` (incidencias) | Recargar en console.anthropic.com; el bot sigue con reglas mientras tanto |

## 5. Mantenimiento

- **Semanal**: `/admin/system` en verde; `df -h /` por debajo del 85 %.
- **Mensual**: ensayo de restauración (sección 3) y copia fuera del servidor.
- **Anual / renovaciones**: dominio `recepzia.com` (Namecheap), buzón `hola@recepzia.com`, saldo de Anthropic y pago de Meta.

## 6. Secretos

- `.env.production` (600): `POSTGRES_PASSWORD`, `AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`, `ANTHROPIC_API_KEY`, `SMTP_*`, modelos y límites. `WA_*` del entorno ya **no se usan**: WhatsApp se configura por negocio en BD.
- En BD, cifrados con `ENCRYPTION_KEY`: tokens de Meta por negocio y claves editadas en `/admin/settings`.
- **Rotar** (pendiente, F3): cambiar `ENCRYPTION_KEY` obliga a volver a cifrar lo guardado en BD (`scripts/encrypt-wa-secrets.ts` como referencia); cambiar `AUTH_SECRET` cierra todas las sesiones; cambiar `POSTGRES_PASSWORD` exige `ALTER USER` en la BD a la vez. Hacerlo con ventana de mantenimiento.
