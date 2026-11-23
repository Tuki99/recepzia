# Cambios de base de datos (producción, Postgres)

Cada cambio del esquema `prisma/schema.postgres.prisma` va acompañado de un
fichero `AAAAMMDD-nombre.sql` aquí. `scripts/deploy.sh` los aplica en orden,
cada uno en su transacción, y los anota en la tabla `"_SchemaChange"`: nunca se
aplica dos veces.

Cómo generar el SQL de un cambio (solo lectura contra producción):

    docker cp prisma/schema.postgres.prisma ruby-web-1:/tmp/s.prisma
    docker exec ruby-web-1 sh -c 'npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel /tmp/s.prisma --script'

Reglas:
- Solo cambios compatibles hacia atrás en el mismo despliegue: añadir tablas o
  columnas con valor por defecto. Borrar o renombrar, en un despliegue posterior
  cuando ya nada use lo antiguo (la vuelta atrás cambia la imagen, no la BD).
- Nada de `BEGIN`/`COMMIT` dentro del fichero: el script los pone.
- `BASELINE` lista los cambios que ya estaban aplicados a mano antes de existir
  este sistema; solo se usa la primera vez.
