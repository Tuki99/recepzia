#!/usr/bin/env bash
# =============================================================================
# Ruby — deploy del rediseño (DS Recepzia) a ruby.recepzia.com
# Lo escribió Claude entero; tú solo lo ejecutas (el harness no me deja
# lanzar SSH contra tu producción). Corre desde tu Git Bash local:
#
#     bash deploy/run-deploy.sh
#
# Es idempotente y defensivo: el paso del Caddy compartido hace backup +
# validate + rollback automático si algo falla, para no tocar tus otros
# servicios (orbit/chairos/n8n/solunet).
# =============================================================================
set -euo pipefail

SERVER="estudio-lab"            # ~/.ssh/config → 10.10.88.10, user jgarcia
APP="/srv/tenants/ruby"
PORT="3032"                     # web publicada en 172.17.0.1:3032
DOMAIN="ruby.recepzia.com"
SEED="${SEED:-none}"            # none = NO siembra (default seguro) · demo = Klasse/Fade Room (SOLO entornos de prueba)
LOCAL="$(cd "$(dirname "$0")/.." && pwd)"

c(){ printf "\n\033[1;36m== %s ==\033[0m\n" "$*"; }
die(){ printf "\n\033[1;31mABORTADO: %s\033[0m\n" "$*" >&2; exit 1; }

[ -f "$LOCAL/.env.production" ] || die "Falta .env.production en $LOCAL (genéralo antes)."

c "0 · Conectividad y prerequisitos en el server"
ssh "$SERVER" 'set -e; docker version >/dev/null && docker compose version >/dev/null \
  && mkdir -p '"$APP"' && echo "OK $(hostname) · docker listo"' \
  || die "No hay docker/compose o no se alcanza $SERVER. ¿VPN levantada?"

c "1 · Recon (solo lectura)"
ssh "$SERVER" '
  echo "-- app dir:"; ls -la '"$APP"' 2>/dev/null | head -20
  echo "-- contenedores:"; docker ps --format "{{.Names}}\t{{.Status}}\t{{.Ports}}"
  echo "-- caddy:"; docker ps --format "{{.Names}}" | grep -i caddy || echo "(sin contenedor caddy)"
'

c "2 · Subir código (tar sobre ssh; no borra BD ni .env del server)"
tar czf - -C "$LOCAL" \
  --exclude=node_modules --exclude=.next --exclude=.git \
  --exclude='prisma/dev.db*' --exclude=.wa-sessions \
  --exclude=_ds_extract --exclude=design-handoff . \
  | ssh "$SERVER" 'mkdir -p '"$APP"' && tar xzf - -C '"$APP"
# .env para la sustitución ${POSTGRES_PASSWORD} del compose + compose a la raíz (build:. = Dockerfile raíz)
ssh "$SERVER" 'cd '"$APP"' \
  && grep -m1 "^POSTGRES_PASSWORD=" .env.production > .env \
  && cp deploy/docker-compose.host.yml docker-compose.host.yml \
  && echo "código + .env.production + compose en su sitio"'

c "3 · Build + arranque (web + postgres)"
ssh "$SERVER" 'cd '"$APP"' && docker compose -f docker-compose.host.yml up -d --build'

c "4 · Arranque de la web (prisma db push corre al iniciar)"
ssh "$SERVER" 'cd '"$APP"' && sleep 10 && docker compose -f docker-compose.host.yml logs --tail=30 web'

c "5 · ¿Responde la web dentro del server?"
ssh "$SERVER" 'for i in 1 2 3 4 5; do \
  code=$(curl -s -o /dev/null -w "%{http_code}" http://172.17.0.1:'"$PORT"'/login || true); \
  echo "intento $i: HTTP $code"; [ "$code" = "200" ] && break; sleep 3; done'

if [ "$SEED" = "demo" ]; then
  c "6 · Sembrar datos demo (Klasse + Fade Room)"
  ssh "$SERVER" 'cd '"$APP"' && docker compose -f docker-compose.host.yml exec -T web npx tsx prisma/seed.ts || echo "(seed: revisa logs si falló)"'
else
  c "6 · Seed omitido (SEED=$SEED) — crea el owner real luego con scripts/create-user.ts"
fi

c "7 · Caddy compartido: publicar $DOMAIN (con backup + validate + rollback)"
ssh "$SERVER" 'set -e
  DOMAIN="'"$DOMAIN"'"; PORT="'"$PORT"'"
  CN=$(docker ps --format "{{.Names}}" | grep -iE "caddy" | head -1)
  [ -z "$CN" ] && { echo "NO_CADDY_CONTAINER — no toco nada. Pega este recon a Claude:"; \
                    docker ps --format "{{.Names}}\t{{.Image}}"; exit 9; }
  # Caddyfile montado en el contenedor caddy
  CF=$(docker inspect "$CN" --format "{{range .Mounts}}{{.Source}}|{{.Destination}}{{\"\n\"}}{{end}}" \
       | awk -F"|" "/[Cc]addyfile/{print \$1; exit}")
  [ -z "$CF" ] || [ ! -f "$CF" ] && { echo "NO_CADDYFILE_MOUNT en $CN — no toco nada. Recon:"; \
       docker inspect "$CN" --format "{{range .Mounts}}{{.Source}} -> {{.Destination}}{{\"\n\"}}{{end}}"; exit 9; }
  echo "Caddyfile host: $CF (contenedor $CN)"
  if grep -q "$DOMAIN" "$CF"; then echo "Ya existe un bloque para $DOMAIN — no duplico."; \
  else
    if grep -qE "^\s*import\b" "$CF"; then
      echo "El Caddyfile usa import; para no romper el include, no apendeo a ciegas."; \
      echo "Pega a Claude estas líneas import para decidir el destino correcto:"; \
      grep -nE "^\s*import\b" "$CF"; exit 9; \
    fi
    TS=$(date +%Y%m%d%H%M%S); cp "$CF" "$CF.bak.$TS"; echo "backup: $CF.bak.$TS"
    printf "\n%s {\n\tencode zstd gzip\n\treverse_proxy 172.17.0.1:%s\n}\n" "$DOMAIN" "$PORT" >> "$CF"
    if docker exec "$CN" caddy validate --config /etc/caddy/Caddyfile 2>/dev/null \
       || docker exec "$CN" caddy validate --config "$CF" 2>/dev/null; then
      docker exec "$CN" caddy reload --config /etc/caddy/Caddyfile 2>/dev/null \
        || docker exec "$CN" caddy reload --config "$CF" 2>/dev/null \
        || docker kill -s SIGHUP "$CN"
      echo "Caddy recargado con el bloque de $DOMAIN."
    else
      echo "VALIDATE FALLÓ — restauro backup y no recargo."; cp "$CF.bak.$TS" "$CF"; exit 9
    fi
  fi
' || { echo; echo ">> El paso Caddy no se completó solo (código 9). Pégame la salida y te doy el comando exacto."; }

c "8 · Verificación final pública"
sleep 3
curl -sS -m 20 -o /dev/null -w "https://$DOMAIN → HTTP %{http_code} (tls=%{ssl_verify_result})\n" "https://$DOMAIN/login" \
  || echo "Aún no responde por HTTPS (puede tardar ~1 min en emitir el certificado, o el paso 7 quedó pendiente)."

c "Hecho. Si algo dio código 9 o HTTP != 200, pégame la salida."
