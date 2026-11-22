#!/usr/bin/env bash
# Restauración de un backup cifrado de Ruby (pareja de backup-db.sh).
# USO:
#   bash scripts/restore-db.sh <backup.dump.gpg>            # ENSAYO: restaura a BD temporal ruby_restore_test y la valida
#   bash scripts/restore-db.sh <backup.dump.gpg> --real     # restaura SOBRE la BD ruby (¡destructivo! pide confirmación)
# Requiere: la clave GPG privada importada en este equipo, contenedor ruby-db-1 corriendo.
set -euo pipefail

FILE="${1:?Uso: restore-db.sh <backup.dump.gpg> [--real]}"
MODE="${2:-dry}"
DB_CONT="ruby-db-1"

[ -f "$FILE" ] || { echo "No existe: $FILE"; exit 1; }

echo "· Descifrando $FILE…"
TMP=$(mktemp /tmp/ruby-restore-XXXX.dump)
trap 'rm -f "$TMP"' EXIT
gpg --decrypt --output "$TMP" "$FILE"

if [ "$MODE" = "--real" ]; then
  echo "⚠️  VAS A SOBRESCRIBIR LA BASE DE DATOS 'ruby' ENTERA."
  read -r -p "Teclea RESTAURAR para continuar: " CONF
  [ "$CONF" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }
  docker exec -i "$DB_CONT" pg_restore -U ruby -d ruby --clean --if-exists < "$TMP"
  echo "✔ Restaurado sobre 'ruby'. Reinicia el web: docker compose -f docker-compose.host.yml restart web"
else
  echo "· ENSAYO: restaurando a BD temporal ruby_restore_test…"
  docker exec "$DB_CONT" psql -U ruby -d postgres -c "DROP DATABASE IF EXISTS ruby_restore_test;" >/dev/null
  docker exec "$DB_CONT" psql -U ruby -d postgres -c "CREATE DATABASE ruby_restore_test;" >/dev/null
  docker exec -i "$DB_CONT" pg_restore -U ruby -d ruby_restore_test --no-owner < "$TMP"
  echo "· Validando contenido…"
  docker exec "$DB_CONT" psql -U ruby -d ruby_restore_test -t -c \
    "SELECT 'tenants: '||count(*) FROM \"Tenant\" UNION ALL SELECT 'users: '||count(*) FROM \"User\" UNION ALL SELECT 'bookings: '||count(*) FROM \"Booking\";"
  docker exec "$DB_CONT" psql -U ruby -d postgres -c "DROP DATABASE ruby_restore_test;" >/dev/null
  echo "✔ ENSAYO OK: el backup es restaurable. (Para restaurar de verdad: --real)"
fi
