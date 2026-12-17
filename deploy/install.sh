#!/bin/sh
# Run on the Pi: sudo -n sh install.sh release.tar.gz apache-musiclearn.conf RELEASE
set -eu
archive=$1
config=$2
release=$3
case "$release" in ''|*[!0-9A-Za-z-]*) echo 'Invalid release name' >&2; exit 1;; esac
base=/var/www/musiclearn
conf=/etc/apache2/conf-available/musiclearn.conf
backup=/var/backups/musiclearn-$release
mkdir -p "$base/releases" "$backup"
[ ! -e "$base/releases/$release" ] || { echo 'Release already exists' >&2; exit 1; }
old=$(readlink "$base/current" || true)
was_enabled=0
[ ! -e /etc/apache2/conf-enabled/musiclearn.conf ] || was_enabled=1
[ ! -f "$conf" ] || cp -p "$conf" "$backup/apache-musiclearn.conf"
printf '%s\n' "$old" > "$backup/previous-release"
rollback() {
    if [ -n "$old" ]; then
        ln -s "$old" "$base/rollback-$release"
        mv -Tf "$base/rollback-$release" "$base/current"
    else
        rm -f "$base/current"
    fi
    if [ -f "$backup/apache-musiclearn.conf" ]; then
        cp -p "$backup/apache-musiclearn.conf" "$conf"
    fi
    if [ "$was_enabled" -eq 0 ]; then a2disconf musiclearn >/dev/null; fi
    apache2ctl configtest && systemctl reload apache2
}
mkdir "$base/releases/$release"
tar -xzf "$archive" --no-same-owner -C "$base/releases/$release"
chown -R root:root "$base/releases/$release"
find "$base/releases/$release" -type d -exec chmod 755 {} +
find "$base/releases/$release" -type f -exec chmod 644 {} +
if [ "$config" != "$conf" ]; then install -m 644 "$config" "$conf"; fi
trap 'rollback' EXIT
ln -s "releases/$release" "$base/pending-$release"
mv -Tf "$base/pending-$release" "$base/current"
a2enconf musiclearn >/dev/null
apache2ctl configtest
systemctl reload apache2
# Apache reloads asynchronously, so give the new configuration a moment.
curl --fail --silent --retry 10 --retry-delay 1 --retry-all-errors http://127.0.0.1/musiclearn/ >/dev/null
curl --fail --silent --retry 10 --retry-delay 1 --retry-all-errors http://127.0.0.1/musiclearn/content.js >/dev/null
trap - EXIT
printf 'Deployed: %s; rollback metadata: %s\n' "$release" "$backup"
