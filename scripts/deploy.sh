#!/usr/bin/env bash
set -euo pipefail
# Executed on the VPS by GitHub Actions. Application data stays outside releases.
release=${1:?release identifier required}
[[ "$release" =~ ^[a-f0-9]{40}-[0-9]+-[0-9]+$ ]] || exit 2
root=/srv/cloudsierra
target="$root/releases/$release"
archive="$root/incoming-$release.tar.gz"
test -f "$root/shared/.env"
test -f "$root/shared/dev.db"
test ! -e "$target"
command -v node >/dev/null
command -v sqlite3 >/dev/null
exec 9>"$root/deploy.lock"
flock -n 9 || { echo 'Another deployment is running'; exit 1; }
mkdir -p "$target" "$root/backups"
tar -xzf "$archive" -C "$target"
ln -s "$root/shared/.env" "$target/.env"
cd "$target"
npm ci --include=dev
npm run build
# Schema changes require an explicit reviewed migration, not an automatic db push.
previous=$(readlink -f "$root/current" || true)
if [[ -n "$previous" && -f "$previous/prisma/schema.prisma" ]]; then
  cmp -s "$previous/prisma/schema.prisma" prisma/schema.prisma || {
    echo 'Schema changed: apply a reviewed migration and update the baseline before deploying.'
    exit 1
  }
fi
sqlite3 "$root/shared/dev.db" ".backup '$root/backups/$release.db'"
switched=false
rollback() {
  if [[ "$switched" == true && -n "$previous" && -d "$previous" ]]; then
    ln -sfn "$previous" "$root/current.rollback"
    mv -Tf "$root/current.rollback" "$root/current"
    sudo -n /usr/bin/systemctl restart cloudsierra
    echo 'Previous release restored; inspect journalctl for failure details.'
  fi
}
trap rollback ERR
ln -s "$target" "$root/current.next"
mv -Tf "$root/current.next" "$root/current"
switched=true
sudo -n /usr/bin/systemctl restart cloudsierra
for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:3000/login >/dev/null; then
    switched=false
    echo "Deployment ready: $release"
    exit 0
  fi
  sleep 2
done
echo 'Health check failed'
false
