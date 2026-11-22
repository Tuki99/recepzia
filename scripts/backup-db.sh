#!/usr/bin/env bash
# Backup CIFRADO de la BD de Ruby.
# Cifra con la clave PÚBLICA de Alberto (deploy/recepzia-backup-pub.asc); la
# clave PRIVADA vive SOLO en su máquina Windows. El script NO contiene ningún
# secreto -> es seguro dejarlo en el repo y ejecutarlo desde cron.
# La copia off-server se hace tirando (pull) desde Windows con scp, o por el
# cron de Fase C hacia un destino remoto.
set -euo pipefail

REPO_DIR="/srv/tenants/ruby"
PUBKEY="${REPO_DIR}/deploy/recepzia-backup-pub.asc"
OUT_DIR="${REPO_DIR}/.backups"
KEEP="${KEEP:-14}"
DB_CONTAINER="${DB_CONTAINER:-ruby-db-1}"
DB_USER="${DB_USER:-ruby}"
DB_NAME="${DB_NAME:-ruby}"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="${OUT_DIR}/ruby-${STAMP}.dump.gpg"
mkdir -p "$OUT_DIR"

# pg_dump en formato custom (-Fc) -> cifrado GPG -> fichero .dump.gpg
docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc \
  | gpg --batch --yes --trust-model always --recipient-file "$PUBKEY" \
        --encrypt --output "$OUT"

# Rotación: conservar solo los KEEP más recientes
ls -1t "${OUT_DIR}"/ruby-*.dump.gpg 2>/dev/null | tail -n +"$((KEEP+1))" | xargs -r rm -f

SIZE="$(du -h "$OUT" | cut -f1)"
echo "backup OK: $OUT ($SIZE)"

# Deja constancia en la auditoría (visible en /admin/audit y /admin/system)
SIZE=$(du -h "$OUT" 2>/dev/null | cut -f1 || echo "?")
docker exec ruby-db-1 psql -U ruby -d ruby -c "INSERT INTO \"AuditLog\" (id, \"tenantId\", actor, action, entity, \"entityId\", summary, \"createdAt\") VALUES ('bk'||substr(md5(random()::text),1,22), NULL, 'cron', 'backup.done', 'backup', 'db', 'Backup cifrado OK: '||'$SIZE', now());" >/dev/null 2>&1 || true
