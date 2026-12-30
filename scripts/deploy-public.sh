#!/usr/bin/env bash
set -euo pipefail

host=${1:?Usage: bash scripts/deploy-public.sh LOCAL_IPV4 [PORT] [preview]}
port=${2:-3100}
session=apex-public
case "${3:-public}" in
  public)
    if [[ "$port" == 3104 ]]; then echo "TCP 3104 is reserved." >&2; exit 1; fi
    ;;
  preview)
    if [[ "$port" =~ ^310[0-4]$ ]]; then
      echo "Use a separate port for the preview, for example 3105." >&2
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
channel=$(git -C "$repo" show "$commit:release-channel")
case "$channel" in main|apex-next) ;; *) exit 1 ;; esac
# A legacy cron runner always fetches main. Never let it downgrade Next.
if [[ "$session" == apex-public && -f "$current/release-channel" &&
      "$(cat "$current/release-channel")" != "$channel" && "${APEX_CHANNEL:-}" != "$channel" ]]; then
  echo 'Changing release channels needs an explicit target.' >&2
  exit 1
fi
# The installed updater runs this file from Git, even when Next itself
# hasn't changed. Leave connected players and the active build ID intact.
if [[ $session == apex-public && $channel == apex-next && $port == 3100 &&
      ${APEX_CHANNEL:-} == apex-next && -n ${APEX_UPDATE_STATE:-} ]]; then
  active=$(curl --noproxy '*' -fsS --max-time 3 "http://$host:$port/api/session" |
    sed -n 's/.*"build":"\([0-9a-f]\{40\}\)".*/\1/p' || true)
  if [[ ! $active =~ ^[0-9a-f]{40}$ ]]; then
    echo "Cannot verify active build. Leaving Next in place." >&2
    exit 1
  fi
  # Single maintenance delivery. Fail closed if either the live Next build
  # or the reviewed installer base has changed. No game is installed here.
  if [[ $active != 0a6eb430afb348f257fc528df1252cafc0c4f5e3 ||
        $(git -C "$repo" rev-parse --verify "$commit^") != 2ad4a726354fd03a269dc5232091825ac968142f ]]; then
    echo 'Unexpected revision for TCP 3104 startup setup.' >&2
    exit 1
  fi
  if git -C "$repo" diff --quiet "$active" "$commit" -- . \
      ':(exclude)README.md' ':(exclude)apex-restart.sh' ':(exclude)scripts/deploy-public.sh' \
      ':(exclude)scripts/start-classic.sh' ':(exclude)scripts/start-surprise.sh'; then
    for operation in --enable-boot --check-boot; do
      git -C "$repo" show "$commit:scripts/start-surprise.sh" |
        bash -s -- "$repo" "$host" "$operation" 8>&-
    done
    exit 0
  fi
  echo 'Changes outside the deployment files. Maintenance cancelled.' >&2
  exit 1
fi
release=$(mktemp -d "$releases/release.XXXXXXXX")
keep_release=false
history_tmp=
trap 'if ! $keep_release; then rm -rf -- "$release"; fi; if [[ -n "$history_tmp" ]]; then rm -f -- "$history_tmp"; fi' EXIT

git -C "$repo" archive "$commit" | tar -x -C "$release"
(
  cd -- "$release"
  npm ci --no-audit --no-fund
  npm run build
  node --test
)

if tmux has-session -t "=$session" 2>/dev/null; then
  tmux kill-session -t "=$session"
fi
deployed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
browser_update=("APEX_BROWSER_UPDATE_REPO=" "APEX_BROWSER_UPDATE_STATE=")
if [[ "$session" == apex-public ]]; then
  browser_update=("APEX_BROWSER_UPDATE_REPO=$repo" "APEX_BROWSER_UPDATE_STATE=$releases/browser-update.tsv")
fi
start_release() {
  local dir=$1 hash=$2 timestamp=$3
  tmux new-session -d -s "$session" -c "$dir" \
    env "HOST=$host" "PORT=$port" "APEX_BUILD=$hash" "APEX_DEPLOYED_AT=$timestamp" \
    "APEX_DEPLOY_HISTORY=$history" "APEX_RACE_RECORDS_PATH=$releases/race-records.json" "${browser_update[@]}" "$node_bin" server.js 8>&-
}
printf '%s %s\n' "$commit" "$deployed_at" > "$release/.deployment"
start_release "$release" "$commit" "$deployed_at" || echo 'Startup failed' >&2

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
    # The old updater runs this script straight from the fetched commit. Sync
    # only after the new game is healthy and outside its rollback path.
    if [[ $session == apex-public && $channel == apex-next ]]; then
      if [[ $port == 3100 && -n ${APEX_UPDATE_STATE:-} ]]; then
        bash "$release/scripts/start-classic.sh" "$repo" "$host" 8>&- ||
          echo 'Classic failed to start. Next is running.' >&2
        bash "$release/scripts/start-surprise.sh" "$repo" "$host" 8>&- ||
          echo 'TCP 3104 installation failed. Next is running.' >&2
      fi
      bash "$release/scripts/sync-genesis.sh" "$repo" "$host" "$port" 8>&- ||
        echo 'Genesis update failed. Next is running. See /version.' >&2
    fi
    exit 0
  fi
  sleep .5
done

tmux kill-session -t "=$session" 2>/dev/null || true
if [[ "$old_release" == "$releases"/release.* && -d "$old_release" ]]; then
  if [[ -s "$old_release/.deployment" ]]; then
    read -r previous time < "$old_release/.deployment"
  elif [[ -s "$history" ]]; then
    read -r time previous < <(tail -n 1 "$history")
  fi
  start_release "$old_release" "${previous:-}" "${time:-}"
  echo "Restarted previous release." >&2
fi
echo "The game did not respond on $host:$port. Check the interface address and listening ports." >&2
exit 1
