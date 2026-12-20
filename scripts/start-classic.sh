#!/usr/bin/env bash
# Run the last pre-Next game in its own directory, with no release-switch API.
set -euo pipefail
repo=${1:?repository}
host=${2:?local IPv4 address}
[[ "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ && "$host" != 0.0.0.0 ]] || exit 1
revision=e2e0e0e6aa92b63ba63c515ef32f204be929492b
base="$HOME/.apex-classic"
release="$base/$revision"
url="http://$host:3103"
mux=(tmux -L apex-classic)
mkdir -p "$base"
exec 7>"$base/start.lock"
flock -w 60 7
healthy() {
  local data
  data=$(curl --noproxy '*' -fsS --max-time 2 "$url/api/session" 2>/dev/null) &&
    [[ "$data" == *'"build":"'"$revision"'"'* ]]
}
if healthy; then echo "Classic already running at $url/"; exit 0; fi
if "${mux[@]}" has-session -t '=classic' 2>/dev/null; then
  echo 'Classic session exists but did not respond.' >&2
  exit 1
fi
sockets=$(ss -H -ltn 'sport = :3103')
if [[ -n "$sockets" ]]; then echo 'TCP 3103 is occupied.' >&2; exit 1; fi

if [[ ! -d "$release" ]]; then
  stage=$(mktemp -d "$base/stage.XXXXXXXX")
  trap 'rm -rf -- "$stage"' EXIT
  git -C "$repo" archive "$revision" | tar -xf - -C "$stage"
  (
    cd "$stage"
    npm ci --no-audit --no-fund --prefer-offline
    npm run build
    npm prune --omit=dev --no-audit --no-fund
    test -s dist/index.html
  )
  mv "$stage" "$release"
  trap - EXIT
fi
"${mux[@]}" new-session -d -s classic -c "$release" env \
  "HOST=$host" PORT=3103 "APEX_BUILD=$revision" "APEX_DEPLOYED_AT=$(date -u +%FT%TZ)" \
  "APEX_RACE_RECORDS_PATH=$base/race-records.json" APEX_DEPLOY_HISTORY= \
  APEX_BROWSER_UPDATE_REPO= APEX_BROWSER_UPDATE_STATE= "$(command -v node)" server.js 7>&-
for attempt in {1..20}; do
  if healthy; then echo "Classic ready at $url/"; exit 0; fi
  sleep .5
done
echo 'Classic did not respond on TCP 3103.' >&2
exit 1
