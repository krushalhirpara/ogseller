#!/bin/sh
set -eu
umask 077
: "${BACKUP_DIR:?Set an external encrypted backup directory}"
: "${PGSERVICE:?Configure a read-only PostgreSQL service and .pgpass}"
mkdir -p "$BACKUP_DIR"
archive="$BACKUP_DIR/ogseller-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --schema=public --schema=seller_private --no-owner --file="$archive"
pg_restore --list "$archive" > "$archive.manifest"
echo "Public schema snapshot created. Back up Auth and private object bytes separately."
