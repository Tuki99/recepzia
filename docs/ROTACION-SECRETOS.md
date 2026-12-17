# Rotación de secretos: lista de comprobación

Preparada el 17-dic-2026. Objetivo: cambiar **todos** los secretos que han estado en copias, chats o archivos `.bak`, sin dejarse ninguno. Se hace en una ventana corta; hoy solo hay negocios de prueba.

## Inventario: qué hay, dónde vive y quién lo genera

| # | Secreto | Dónde vive | Lo genera | Qué pasa al cambiarlo |
|---|---|---|---|---|
| 1 | `POSTGRES_PASSWORD` | `.env.production` + usuario `ruby` en Postgres | Claude (aleatorio) | Hay que cambiarlo **a la vez** en la BD (`ALTER USER`) y en el `.env`, y reiniciar `web` |
| 2 | `AUTH_SECRET` | `.env.production` | Claude | Se cierran todas las sesiones del panel y caducan los enlaces de recuperación |
| 3 | `CRON_SECRET` | `.env.production` + `~/.ruby-cron-secret` | Claude | Hay que cambiar los dos a la vez; si no, el cron da 401 |
| 4 | `ENCRYPTION_KEY` | `.env.production` | Claude | **Hay que volver a cifrar** lo guardado en BD: `telegram.token`, `telegram.webhookSecret` y los secretos de Meta de 2 negocios. Necesita un script (`scripts/rotate-encryption-key.ts`, por escribir y probar antes) |
| 5 | `ANTHROPIC_API_KEY` | `.env.production` | **Alberto**, en la consola de Anthropic | El bot y el asistente usan la nueva; después se revoca la vieja |
| 6 | `SMTP_PASS` (`SMTP_USER` en `mail.solunet.es`) | `.env.production` | **Alberto**, en su servidor de correo | Avisos, recuperación de contraseña e informes |
| 7 | Token del bot de Telegram | BD (`telegram.token`, cifrado) | **Alberto**, con @BotFather → `/revoke` | **Ya hay un bot configurado en el panel** (POR CONFIRMAR cuál es). Se pega el nuevo en `/admin/settings` |
| 8 | `telegram.webhookSecret` | BD (cifrado) | Claude o el panel | Hay que volver a registrar el webhook de Telegram |
| 9 | `WA_*` del entorno | `.env.production` | — | **No se usan**: se borran |
| 10 | Secretos de Meta por negocio | BD (`Tenant`, cifrados) | Meta | 2 negocios de prueba los tienen; se rehacen con la cuenta de Meta nueva |
| 11 | Contraseña SSH/sudo de `jgarcia` | Servidor | **Alberto** | Ya rotada; luego se desactiva el acceso con contraseña |
| 12 | Claves SSH autorizadas | `~/.ssh/authorized_keys` | — | ✅ Limpiadas el 17-dic (quedan 4) |
| 13 | Clave de copias (GPG) | PC de Alberto + KeePass | Alberto | ✅ Nueva el 17-dic |

## Enlaces que necesitará Alberto

- Anthropic, claves de API: https://console.anthropic.com/settings/keys (crear la nueva → pegarla donde indique Claude → revocar la vieja).
- Anthropic, saldo y límites: https://console.anthropic.com/settings/billing
- Telegram: abrir **@BotFather** → `/mybots` → elegir el bot → **API Token** → **Revoke current token**.
- Correo `mail.solunet.es`: el panel de administración del servidor de correo de Solunet (POR CONFIRMAR qué software es: Plesk, Mailcow, iRedMail…). Cambiar la contraseña del buzón que figura como `SMTP_USER`.
- Panel de Recepzia: https://ruby.recepzia.com/admin/settings (Telegram) y https://ruby.recepzia.com/admin/system (comprobación).

## Orden en la ventana (≈ 20 min)

1. Copia de la BD (`scripts/backup-db.sh`) y copia del `.env.production` actual en el PC de Alberto (cifrada, en KeePass).
2. Alberto genera la clave nueva de Anthropic y la contraseña de SMTP y las pega donde se le indique (KeePass + chat o archivo temporal, según se decida).
3. Claude genera `POSTGRES_PASSWORD`, `AUTH_SECRET`, `CRON_SECRET` y `ENCRYPTION_KEY` nuevos directamente en el servidor (sin mostrarlos).
4. `ALTER USER ruby PASSWORD …` en Postgres y nuevo `.env.production` (sin `WA_*`).
5. Volver a cifrar los secretos de BD con la clave nueva: `scripts/rotate-encryption-key.ts`. Simula por defecto y escribe con `--apply`. Va todo o nada y es idempotente. Se probó el 17-dic con una copia real: 7 valores recifrados y 7 que descifran con la clave nueva. La BD de producción no está publicada en el host, así que el script se ejecuta en un contenedor `node:22` unido a la red de compose (POR CONFIRMAR el nombre de la red con `docker network ls`), con el código de `~/ruby-dev` y `ENCRYPTION_KEY_OLD` y `ENCRYPTION_KEY_NEW` como variables de entorno.
6. Reiniciar `web` (`docker compose -f docker-compose.host.yml up -d web`) y actualizar `~/.ruby-cron-secret`.
7. Comprobar: `/api/health`, siguiente cron, `/admin/system`, prueba de email y de Telegram.
8. Revocar lo viejo (Anthropic, Telegram) y **borrar** los 5 `.env.production.bak*` y `.env`.
9. Anotar en `docs/DECISIONES.md` y `docs/ESTADO.md`.
