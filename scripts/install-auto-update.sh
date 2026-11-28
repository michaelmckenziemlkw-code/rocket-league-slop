#!/usr/bin/env bash
set -euo pipefail

host=${1:?Usage: sudo bash scripts/install-auto-update.sh VPS_IPV4 [PORT]}
port=${2:-3100}
if [[ $EUID != 0 || ! "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ || "$host" == 0.0.0.0 ||
      ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || ((port > 65535)); then
  echo 'Run as root with the game server IPv4 and TCP port.' >&2
  exit 1
fi
if ! command -v cron >/dev/null; then
  echo 'Install the cron package first.' >&2
  exit 1
fi

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
apex_home=$(getent passwd apexgame | cut -d: -f6)
cd -- "$apex_home"
if ! runuser -u apexgame -- env GIT_TERMINAL_PROMPT=0 timeout 20s \
    git -C "$apex_home/rocket-league-slop" ls-remote --exit-code origin refs/heads/main >/dev/null 2>&1; then
  echo 'apexgame must be able to read main from GitHub without an interactive login.' >&2
  exit 1
fi

install -m 0755 "$script_dir/auto-update.sh" /usr/local/bin/apex-auto-update
schedule=$(mktemp /etc/cron.d/.apex-circuit.XXXXXXXX)
trap 'rm -f -- "$schedule"' EXIT
cat > "$schedule" <<CRON
PATH=/usr/local/bin:/usr/bin:/bin
*/5 * * * * apexgame /usr/local/bin/apex-auto-update $host $port 2>&1 | /usr/bin/logger -t apex-auto-update
CRON
chmod 0644 "$schedule"
mv -f -- "$schedule" /etc/cron.d/apex-circuit
systemctl enable --now cron
echo 'Apex automatic updates are enabled. Follow them with journalctl -t apex-auto-update -f.'
