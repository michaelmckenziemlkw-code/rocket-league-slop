#!/usr/bin/env bash
set -euo pipefail

host=${1:?Usage: bash scripts/deploy-public.sh LOCAL_IPV4 [PORT] [preview]}
port=${2:-3100}
session=apex-public
case "${3:-public}" in
  public) ;;
  preview)
    if [[ "$port" == 3100 || "$port" == 3101 ]]; then
      echo "Use a separate port for the preview, for example 3102." >&2
      exit 1
    fi
    session=apex-preview
    ;;
  *) echo "Expected deployment target public or preview." >&2; exit 1 ;;
esac

repo=${APEX_DEPLOY_REPO:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)}
commit=$(git -C "$repo" rev-parse --verify "${APEX_DEPLOY_REF:-HEAD}^{commit}")
releases="$HOME/.$session"
current="$releases/current"
history="$releases/deployments.tsv"
build_marker='"build":"'"$commit"'"'

if [[ ! "$host" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ || "$host" == 0.0.0.0 ]]; then
  echo "Specify the IPv4 address assigned to the VPS interface." >&2
  exit 1
fi
if [[ ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || ((port > 65535)); then
  echo "Invalid TCP port: $port" >&2
  exit 1
fi

if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  set +u
  . "$HOME/.nvm/nvm.sh"
  nvm use 22
  set -u
fi
node_bin=$(command -v node)
mkdir -p -- "$releases"
exec 8>"$releases/deploy.lock"
if ! flock -n 8; then
  echo "A deployment is already running for $session." >&2
  exit 1
fi
old_release=$(readlink "$current" || true)
release=$(mktemp -d "$releases/release.XXXXXXXX")
keep_release=false
history_tmp=
trap 'if ! $keep_release; then rm -rf -- "$release"; fi; if [[ -n "$history_tmp" ]]; then rm -f -- "$history_tmp"; fi' EXIT

git -C "$repo" archive "$commit" | tar -x -C "$release"
(
  cd -- "$release"
  npm ci
  npm run build
)

if tmux has-session -t "=$session" 2>/dev/null; then
  tmux kill-session -t "=$session"
fi
deployed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
browser_update=("APEX_BROWSER_UPDATE_REPO=" "APEX_BROWSER_UPDATE_STATE=")
if [[ "$session" == apex-public ]]; then
  browser_update=("APEX_BROWSER_UPDATE_REPO=$repo" "APEX_BROWSER_UPDATE_STATE=$releases/browser-update.tsv")
fi
tmux new-session -d -s "$session" -c "$release" \
  env "HOST=$host" "PORT=$port" "APEX_BUILD=$commit" "APEX_DEPLOYED_AT=$deployed_at" \
  "APEX_DEPLOY_HISTORY=$history" "APEX_RACE_RECORDS_PATH=$releases/race-records.json" "${browser_update[@]}" "$node_bin" server.js 8>&-

for attempt in {1..12}; do
  if tmux has-session -t "=$session" 2>/dev/null &&
      response=$(curl --noproxy '*' -fsS --max-time 2 "http://$host:$port/api/session" 2>/dev/null) &&
      [[ "$response" == *"$build_marker"* ]]; then
    echo "$response"
    keep_release=true
    ln -sfn -- "$release" "$current"
    history_tmp=$(mktemp "$releases/.deployments.XXXXXXXX")
    {
      if [[ -f "$history" ]]; then tail -n 11 "$history"; fi
      printf '%s\t%s\n' "$deployed_at" "$commit"
    } > "$history_tmp"
    mv -f -- "$history_tmp" "$history"
    if [[ "$old_release" == "$releases"/release.* && "$old_release" != "$release" ]]; then
      rm -rf -- "$old_release"
    fi
    echo "Game URL: http://$host:$port/"
    exit 0
  fi
  sleep .5
done

tmux kill-session -t "=$session" 2>/dev/null || true
echo "The game did not respond on $host:$port. Check the interface address and listening ports." >&2
exit 1
