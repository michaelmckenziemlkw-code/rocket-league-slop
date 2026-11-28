#!/usr/bin/env bash
set -euo pipefail

if [[ $EUID != 0 ]]; then
  echo 'Run as root to install the Apex update command.' >&2
  exit 1
fi

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
install -m 0755 "$script_dir/auto-update.sh" /usr/local/bin/apex-auto-update
if [[ -f /etc/cron.d/apex-circuit ]]; then
  mv -f -- /etc/cron.d/apex-circuit /root/apex-circuit.cron.disabled
fi
echo 'Apex updates are available on demand.'
