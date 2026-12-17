#!/bin/sh
# Install/update the local-only sync service; never overwrite the database.
set -eu
source_file=$1
service_file=$2
backup_script=$3
backup_service=$4
backup_timer=$5
id musiclearn-sync >/dev/null 2>&1 || useradd --system --home-dir /var/lib/musiclearn-sync --shell /usr/sbin/nologin musiclearn-sync
install -d -m 755 /opt/musiclearn-sync
# Consistent SQLite backup before every update. Kept outside the web tree.
if [ -f /var/lib/musiclearn-sync/sync.sqlite3 ]; then
    backup=/var/backups/musiclearn-sync
    install -d -m 700 "$backup"
    python3 - "$backup" <<'PY'
import datetime,sqlite3,sys
name=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
with sqlite3.connect('/var/lib/musiclearn-sync/sync.sqlite3') as source, sqlite3.connect(sys.argv[1]+'/'+name+'.sqlite3') as target:
    source.backup(target)
PY
fi
if [ -f /opt/musiclearn-sync/sync_server.py ]; then cp -p /opt/musiclearn-sync/sync_server.py /opt/musiclearn-sync/sync_server.previous.py; fi
install -m 644 "$source_file" /opt/musiclearn-sync/sync_server.py
install -m 644 "$service_file" /etc/systemd/system/musiclearn-sync.service
install -m 644 "$backup_script" /opt/musiclearn-sync/backup_sync.py
install -m 644 "$backup_service" /etc/systemd/system/musiclearn-sync-backup.service
install -m 644 "$backup_timer" /etc/systemd/system/musiclearn-sync-backup.timer
systemctl daemon-reload
systemctl enable --now musiclearn-sync-backup.timer >/dev/null
systemctl enable musiclearn-sync.service >/dev/null
systemctl restart musiclearn-sync.service
# Wait briefly for systemd to start Python.
i=0
until curl --fail --silent http://127.0.0.1:8771/health >/dev/null; do
    i=$((i+1)); [ "$i" -lt 20 ] || { systemctl status musiclearn-sync.service --no-pager; exit 1; }
    sleep 1
done
systemctl start musiclearn-sync-backup.service
printf 'Sync service healthy; SQLite state stays in /var/lib/musiclearn-sync\n'
