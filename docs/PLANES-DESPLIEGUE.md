# Planes y cupos: cómo desplegarlo (rama `planes-cupos`)

Preparado el 19/12/2026. **No se ha desplegado nada.** Cada paso que toque producción necesita el visto bueno de Alberto (`docs/OPERACIONES.md`).

## 0. Antes de empezar: dos bloqueos

1. **Desde dónde se despliega (decisión D-07, pendiente).**
   - `scripts/deploy.sh` solo funciona desde `~/ruby-dev`. Hace un *fast-forward* de `/srv/tenants/ruby` (rama `main`, commit `8b2b293`).
   - Esta rama sale de `~/recepzia`, que tiene el historial reescrito. **No se puede desplegar con `deploy.sh` tal como está.**
   - Le pasa lo mismo a `multisector-subdominios`. Hay que resolver D-07 una sola vez para las dos ramas: la opción recomendada en `docs/DECISIONES.md` es la (b), con una ventana de mantenimiento.
2. **Va después de la rama de sectores, o junto con ella.**
   - `planes-cupos` sale de `multisector-subdominios` (`f8ea993`).
   - Comprobado el 19/12/2026: se une sin conflictos con la punta actual de esa rama (`7880855`). En la unión, `tsc` no da errores y pasan 474 tests (65 archivos).
   - La unión no se ha hecho en ninguna rama: hacerla es decisión de Alberto.

## 1. Qué cambia en producción

**Base de datos:** `prisma/changes/20261218-planes-cupos.sql`. Es compatible hacia atrás: la versión anterior de la app funciona con la base ya cambiada.

| Cambio | Detalle |
|---|---|
| `Tenant.plan` | El valor por defecto pasa de `'ruby'` a `'equipo'`. No cambia ningún dato |
| `Tenant.founder` | Nuevo, `false` por defecto |
| `Tenant.setupFeeBilled` | Nuevo, `false` por defecto |
| `WaConversation.aiWindowAt` | Nuevo, vacío por defecto |
| Tabla `BotMonthlyUsage` | Nueva |

El SQL se ha comprobado con `prisma migrate diff` entre el esquema anterior y el nuevo (sin conectarse a producción) y da lo mismo.

**App:**
- planes Solo, Equipo, Salud y Dental;
- contador mensual de conversaciones;
- avisos al 80 % y al 100 %;
- `/admin/consumo` y su CSV;
- tarjeta «Tu plan» en Ajustes;
- plan según el sector al dar de alta.

El tope diario de IA no cambia.

**Datos:** ninguno, hasta que se ejecute el script del paso 4.

## 2. Copia de seguridad

```bash
bash /srv/tenants/ruby/scripts/backup-db.sh
ls -lt /srv/tenants/ruby/.backups | head -3     # comprobar que hay una copia de ahora
```

## 3. Desplegar

Cuando D-07 esté resuelto y la rama esté unida a la que se despliega:

```bash
cd <copia desde la que se despliega>
git status                 # limpio
bash scripts/deploy.sh     # tests → imagen → prisma/changes (incluye 20261218-planes-cupos.sql) → arranque → salud → vuelta atrás si falla
```

Para comprobar que ha ido bien:

```bash
curl -s http://172.17.0.1:3032/api/health                    # "ok":true
docker exec -i ruby-db-1 psql -U ruby -d ruby -At -c 'SELECT name FROM "_SchemaChange" ORDER BY 1 DESC LIMIT 3'
docker exec -i ruby-db-1 psql -U ruby -d ruby -At -c 'SELECT count(*) FROM "BotMonthlyUsage"'   # 0 recién desplegado
```

## 4. Pasar los negocios a los planes nuevos

Primero solo lista; no cambia nada:

```bash
docker exec -i ruby-web-1 npx tsx scripts/planes-antiguos.ts
```

- Cada negocio pasa al plan de su sector: dental → Dental; fisio, podología y clínica → Salud; el resto → Equipo.
- **El precio pactado no se toca.** Si no coincide con el del plan, el script lo indica; se revisa en la ficha del negocio.
- Mientras no se aplique, la app ya trata `ruby` y `ruby_pro` como Equipo.

Con el visto bueno de Alberto:

```bash
docker exec -i ruby-web-1 npx tsx scripts/planes-antiguos.ts --aplicar
```

**POR CONFIRMAR:** que la imagen tenga `tsx` y la carpeta `scripts/`. Si no, se ejecuta con `DATABASE_URL` desde la copia de trabajo, igual que `scripts/nombres-por-sector.ts`.

## 5. Ajustes en el admin (a mano)

En cada ficha (`/admin/tenants/<id>`):
- revisar el plan y el precio;
- marcar «Fundador» en los negocios que lo sean (solo en el plan Equipo; el precio se fija en 49 €);
- en Salud y Dental, marcar «Alta de 149 € ya facturada» si ya se ha cobrado.

## 6. Comprobar con uso real

1. **Una conversación de WhatsApp real** con la IA activa en un negocio de prueba:
   - en su ficha, «Conversaciones este mes» sube a 1;
   - un segundo mensaje del mismo cliente en menos de 24 h no suma.
2. **El simulador del panel** (`/dashboard/whatsapp/probar`) no suma.
3. **Avisos.** Para probarlos sin esperar, en un negocio de prueba:

   ```sql
   UPDATE "BotMonthlyUsage" SET conversations = 119
   WHERE "tenantId" = '<id de prueba>' AND month = to_char(now() AT TIME ZONE 'Europe/Madrid', 'YYYY-MM');
   ```

   Con el plan Solo, la siguiente conversación real da el 80 %. Tienen que llegar:
   - el aviso en el panel del dueño;
   - un Telegram al dueño, si lo tiene vinculado;
   - un Telegram y un correo a Alberto.
4. **Informe:** `/admin/consumo` muestra el mes anterior, «Mes siguiente» lleva al actual y «Descargar CSV» se abre bien en Excel.

## 7. Volver atrás

```bash
docker tag ruby-web:previous ruby-web:latest
docker compose -f /srv/tenants/ruby/docker-compose.host.yml up -d --no-build --no-deps web
```

- La base de datos se queda como está: la versión anterior no usa las columnas nuevas ni la tabla.
- Si ya se aplicó el paso 4, los negocios tendrán `plan = 'equipo'` (o `salud`, `dental`…).
  - La lista de flota de la versión anterior lo enseña sin problema.
  - En la ficha antigua, el desplegable de plan saldría sin opción marcada. **No hay que guardar ninguna ficha mientras se esté en la versión anterior.**
