# Ruby — Manual de operación (para Alberto, sin programar)

Todo lo del día a día se hace desde el panel: **https://ruby.recepzia.com** (tu usuario admin).
Este manual es para lo que NO es día a día: averías, backups y mantenimiento.
El servidor es `5.181.47.71`, usuario `jgarcia`. Para entrar: `ssh jgarcia@5.181.47.71`.

---

## 0. HAZLO HOY (10 minutos, una sola vez)

1. **Crea tu admin personal con tu email real** (para poder recuperar tu contraseña tú solo):
   Panel → `/admin/users` → Crear usuario → rol **Administrador** → email `albertogq@solunet.es`.
   Apunta la contraseña que te muestre (se enseña una sola vez) o cámbiala al entrar.
   *Por qué: el usuario `admin@recepzia.com` no es un buzón real — el «¿Has olvidado tu contraseña?» no puede escribirle. Con tu email real, sí.*
2. **Guarda la clave de los backups en 2 sitios**: el fichero
   `Documentos/01-Recepzia/backups/clave/recepzia-backups-2026-PRIVADA-GUARDAME.asc`
   → cópialo a un USB y a tu gestor de contraseñas. Sin él, los backups no se pueden abrir.
3. **Avisos por Telegram (ya montados en tu PC, solo falta tu bot)**: en Telegram habla con
   @BotFather → `/newbot` → nombre «Recepzia Avisos» → te da un TOKEN. Pégalo en
   `~/.config/recepzia/telegram.env` (línea `TG_TOKEN=`), abre tu bot y dale a `/start`,
   y ejecuta `recepzia-telegram-activar.sh` (o pídemelo). Desde entonces: aviso automático
   si una web cae o el backup/disco van mal, y `/status` para consultar cuando quieras.
   (UptimeRobot es opcional como tercera pata: https://uptimerobot.com, 5 min.)

---

## 1. «La web no carga»

```bash
ssh jgarcia@5.181.47.71
docker ps                      # ¿están ruby-web-1, ruby-db-1 y ruby-edge "Up"?
docker logs --tail 50 ruby-web-1   # ¿algún error al final?
```

Reinicio suave (arregla el 90% de los casos):
```bash
cd /srv/tenants/ruby
docker compose -f docker-compose.prod.yml -f docker-compose.host.yml up -d
```
⚠️ **SIEMPRE con los dos `-f`**. Con uno solo, la web queda sin puerto (error 502) y
la base de datos puede apuntar a un volumen vacío.

Si el servidor entero no responde (ni ssh): reinícialo desde el panel de tu proveedor de
hosting. Al arrancar, todo se levanta solo (los contenedores tienen arranque automático).

## 2. «El bot no contesta al WhatsApp»

1. Panel → `/admin/system`: mira «última ejecución del cron» (debe ser hace <10 min).
2. `docker logs --tail 100 ruby-web-1 | grep -i webhook` — ¿llegan mensajes?
3. **Causa más típica: el token de Meta ha caducado o el método de pago de Meta falló.**
   Ve a https://business.facebook.com → WhatsApp → comprueba el estado del número.
   Si hay token nuevo: panel del negocio → WhatsApp → pega el nuevo «Access Token» → Guardar.
4. Prueba controlada desde el servidor (simula un mensaje del cliente):
   ```bash
   bash /home/jgarcia/wa-e2e.sh "hola"     # debe responder: webhook HTTP:200
   ```

## 3. «Me llegó el email de aviso de disco» (o quieres comprobarlo)

```bash
ssh jgarcia@5.181.47.71
df -h /                        # ¿al 90%+?
docker builder prune -af       # libera restos de compilaciones (seguro)
docker image prune -f          # imágenes sueltas (seguro)
du -sh /srv/tenants/ruby/.backups   # los backups rotan solos (14 días), no deberían crecer
```

## 4. Backups y restauración

- Se hacen **solos cada noche a las 04:30**, cifrados, en `/srv/tenants/ruby/.backups/`.
- Si fallan >26h, **te llega un email automático**.
- Una vez al mes, baja uno a tu PC (copia en frío):
  ```bash
  scp jgarcia@5.181.47.71:/srv/tenants/ruby/.backups/$(ssh jgarcia@5.181.47.71 'ls -t /srv/tenants/ruby/.backups | head -1') ~/Descargas/
  ```
- **Restaurar**: instrucciones en `Documentos/01-Recepzia/backups/clave/LEEME.md`
  (se descifra con TU clave privada, en tu PC) y script guiado en el servidor:
  `/srv/tenants/ruby/scripts/restore-db.sh`.
- ⚠️ Los backups anteriores al 22-jul-2026 por la tarde NO sirven (clave antigua perdida).

## 5. Usuarios y contraseñas

- Cualquier contraseña se resetea desde el panel: `/admin/users` → usuario → «Nueva clave»
  (se muestra una sola vez). Los dueños pueden usar «¿Has olvidado tu contraseña?» del login
  si su usuario tiene email real.
- «Cerrar sesiones» de un usuario expulsa a cualquiera que esté usando su cuenta.
- Si TÚ pierdes el acceso admin: usa el «¿Has olvidado…?» con tu admin personal (punto 0.1).

## 6. Dar de alta un cliente nuevo

1. Panel → `/admin` → «Nuevo negocio» → wizard de 5 pasos (elige el sector: barbería,
   dental, fisio…). Al final te da las credenciales del dueño — **entrégaselas en mano**.
2. Conectar su WhatsApp: sigue `WHATSAPP-ALTA.md` (guía paso a paso).
3. Su plan/precio se ajusta en `/admin` → ficha del negocio.

## 7. Mantenimiento (1 vez por semana, 2 minutos)

- Panel → `/admin/system`: todo en verde (cron, backups, errores).
- ¿Emails de alerta en tu buzón? Si no hay, todo bien — el silencio es bueno aquí.
- Una vez al mes: copia en frío del backup (punto 4) y `df -h /` (disco <85%).

## 8. Renovaciones que NO avisan

| Qué | Dónde | Cuándo |
|---|---|---|
| Dominio recepzia.com | Namecheap (activa auto-renew) | anual |
| Buzón hola@recepzia.com | PrivateEmail/Namecheap | anual |
| Crédito API Anthropic (el cerebro del bot) | console.anthropic.com → Billing | vigila el saldo mensualmente |
| Método de pago en Meta (conversaciones WhatsApp) | business.facebook.com | mensual |

Si el crédito de Anthropic se agota, el bot deja de razonar (contesta el modo básico).
El panel `/admin/settings` te deja cambiar la clave de API y el modelo sin tocar código.
