#!/usr/bin/env bash
# Despliegue de Ruby en un solo comando (desde ~/recepzia, en el servidor; D-07, 19-dic-2026).
#
#   bash scripts/deploy.sh            # tests + imagen + BD + arranque + salud
#   bash scripts/deploy.sh --no-tests # solo si los tests ya se pasaron en este commit
#
# Pasos:
#   1. Comprueba que no hay cambios sin commit.
#   2. TypeScript + tests (base SQLite temporal).
#   3. Construye la imagen ruby-web:<commit> (reintenta: Google Fonts falla a veces).
#   4. Aplica los cambios de BD pendientes de prisma/changes/*.sql (en orden, cada
#      uno en su transacción; se registran en la tabla "_SchemaChange").
#   5. Guarda la versión en marcha como ruby-web:previous y arranca la nueva.
#   6. Comprueba la salud durante 60 s. Si falla, VUELVE SOLA a la anterior.
#   7. Limpia: deja solo latest y previous, y la caché de construcción.
#
# Los cambios de BD deben ser compatibles hacia atrás (añadir columnas con valor
# por defecto, nunca borrar en el mismo despliegue), porque la vuelta atrás solo
# cambia la imagen, no la base de datos.
set -euo pipefail

DEV="${DEV:-$HOME/recepzia}"
PROD="${PROD:-/srv/tenants/ruby}"
COMPOSE="docker compose -f $PROD/docker-compose.host.yml"
HEALTH="http://172.17.0.1:3032/api/health"
DB="docker exec -i ruby-db-1 psql -U ruby -d ruby -v ON_ERROR_STOP=1 -q -At"
RUN_TESTS=1
[ "${1:-}" = "--no-tests" ] && RUN_TESTS=0

say() { printf '\n\033[1m· %s\033[0m\n' "$*"; }
cd "$DEV"

say "1/7 Estado del repositorio"
if [ -n "$(git status --porcelain)" ]; then
  echo "Hay cambios sin commit en $DEV. Haz commit antes de desplegar." >&2
  git status --short >&2
  exit 1
fi
COMMIT="$(git rev-parse --short HEAD)"
TAG="ruby-web:$COMMIT"
echo "Commit $COMMIT · $(git log -1 --pretty=%s)"

if [ "$RUN_TESTS" = 1 ]; then
  say "2/7 TypeScript y tests"
  npx tsc --noEmit -p .
  RUBY_TEST_DATABASE_URL="file:/tmp/ruby-vitest-deploy-$(cat /proc/sys/kernel/random/uuid).db" npx vitest run --reporter=dot
else
  say "2/7 Tests omitidos (--no-tests)"
fi

say "3/7 Imagen $TAG"
for i in 1 2 3 4; do
  if docker build -q --force-rm --build-arg RUBY_COMMIT="$COMMIT" -t "$TAG" . >/tmp/ruby-build.log 2>&1; then echo "imagen lista"; break; fi
  echo "intento $i fallido (registro en /tmp/ruby-build-fallo-$i.log)"; cp /tmp/ruby-build.log "/tmp/ruby-build-fallo-$i.log"; grep -iE "error|failed|fetch" /tmp/ruby-build.log | head -5
  [ "$i" = 4 ] && { echo "No se pudo construir la imagen." >&2; exit 1; }
  sleep 5
done

say "4/7 Cambios de base de datos"
$DB -c 'CREATE TABLE IF NOT EXISTS "_SchemaChange" (name text PRIMARY KEY, "appliedAt" timestamptz NOT NULL DEFAULT now());'
# Primera vez: lo que ya estaba aplicado a mano se marca como hecho (base).
if [ -f prisma/changes/BASELINE ] && [ "$($DB -c 'SELECT count(*) FROM "_SchemaChange"')" = "0" ]; then
  while read -r f; do
    [ -n "$f" ] && $DB -c "INSERT INTO \"_SchemaChange\"(name) VALUES ('$f') ON CONFLICT DO NOTHING;"
  done < prisma/changes/BASELINE
  echo "base registrada"
fi
applied=0
for f in $(ls prisma/changes/*.sql 2>/dev/null | sort); do
  name="$(basename "$f")"
  if [ "$($DB -c "SELECT count(*) FROM \"_SchemaChange\" WHERE name='$name'")" = "0" ]; then
    echo "aplicando $name"
    { echo "BEGIN;"; cat "$f"; echo "INSERT INTO \"_SchemaChange\"(name) VALUES ('$name');"; echo "COMMIT;"; } | $DB
    applied=$((applied+1))
  fi
done
echo "$applied cambio(s) aplicados"

say "5/7 Arranque"
docker tag ruby-web:latest ruby-web:previous 2>/dev/null || true
git -C "$PROD" fetch -q "$DEV" main
git -C "$PROD" merge -q --ff-only FETCH_HEAD
docker tag "$TAG" ruby-web:latest
$COMPOSE up -d --no-build --no-deps web 2>&1 | tail -1

say "6/7 Salud"
ok=0
for i in $(seq 1 20); do
  if out="$(curl -sf "$HEALTH")" && echo "$out" | grep -q '"ok":true'; then ok=1; echo "$out"; break; fi
  sleep 3
done
if [ "$ok" != 1 ]; then
  echo "La nueva versión no responde: VUELTA ATRÁS a la anterior." >&2
  docker tag ruby-web:previous ruby-web:latest
  $COMPOSE up -d --no-build --no-deps web 2>&1 | tail -1
  sleep 8; curl -s "$HEALTH" || true
  exit 1
fi

say "7/7 Limpieza"
keep_latest="$(docker image inspect -f '{{.Id}}' ruby-web:latest)"
keep_prev="$(docker image inspect -f '{{.Id}}' ruby-web:previous 2>/dev/null || echo none)"
for ref in $(docker images ruby-web --format '{{.Repository}}:{{.Tag}}'); do
  id="$(docker image inspect -f '{{.Id}}' "$ref")"
  case "$ref" in ruby-web:latest|ruby-web:previous) continue ;; esac
  if [ "$id" != "$keep_latest" ] && [ "$id" != "$keep_prev" ]; then docker rmi "$ref" >/dev/null 2>&1 || true; fi
  if [ "$id" = "$keep_latest" ] && [ "$ref" != "$TAG" ]; then docker rmi "$ref" >/dev/null 2>&1 || true; fi
done
docker image prune -f >/dev/null 2>&1 || true
docker builder prune -f >/dev/null 2>&1 || true
df -h / | tail -1
echo "Desplegado $COMMIT. Para volver atrás: docker tag ruby-web:previous ruby-web:latest && $COMPOSE up -d --no-build --no-deps web"
