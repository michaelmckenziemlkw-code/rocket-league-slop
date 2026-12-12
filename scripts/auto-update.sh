#!/usr/bin/env bash
set -euo pipefail

host=${1:?Usage: bash scripts/auto-update.sh VPS_IPV4 [PORT]}
port=${2:-3100}
repo=${APEX_DEPLOY_REPO:-$HOME/rocket-league-slop}
export GIT_TERMINAL_PROMPT=0

mark_update() {
  if [[ -z "${APEX_UPDATE_STATE:-}" ]]; then return; fi
  local step=$1 target=${2:-} temporary
  temporary=$(mktemp "$APEX_UPDATE_STATE.XXXXXXXX") || return 0
  if printf '%s\t%s\t%s\n' "$(date +%s)" "$step" "$target" > "$temporary"; then
    mv -f -- "$temporary" "$APEX_UPDATE_STATE" || true
  fi
}

mark_update checking
git_dir=$(git -C "$repo" rev-parse --absolute-git-dir) || { mark_update failed; exit 1; }
exec 9>"$git_dir/apex-auto-update.lock"
flock -n 9 || { mark_update busy; exit 0; }

# Keep the deployment target independent of the working branch and FETCH_HEAD.
channel=${APEX_CHANNEL:-$(cat "$HOME/.apex-public/current/release-channel" 2>/dev/null || echo main)}
case "$channel" in main|apex-next) ;; *) mark_update failed; exit 1 ;; esac
export APEX_CHANNEL="$channel"
ref=refs/apex/auto-update
if ! timeout 60s git -C "$repo" fetch --quiet --no-tags origin "+refs/heads/$channel:$ref" 2>/dev/null; then
  mark_update failed
  echo 'Apex update: cannot fetch branch from GitHub. Check access as apexgame.' >&2
  exit 1
fi
commit=$(git -C "$repo" rev-parse --verify "$ref^{commit}")
if status=$(curl --noproxy '*' -fsS --max-time 3 "http://$host:$port/api/session" 2>/dev/null) &&
    [[ "$status" == *'"build":"'"$commit"'"'* ]]; then
  # A retry or a new web build needs no restart of the game.
  if [[ $channel == apex-next && -n ${APEX_UPDATE_STATE:-} ]]; then
    bash "$(dirname "${BASH_SOURCE[0]}")/sync-genesis.sh" "$repo" "$host" "$port" 9>&- ||
      echo 'Genesis update failed. Next is running. See /version.' >&2
  fi
  mark_update current "$commit"
  exit 0
fi

mark_update deploying "$commit"
echo "Apex update: deploying $commit to $host:$port"
runner=$(mktemp)
trap 'rm -f -- "$runner"' EXIT
git -C "$repo" show "$commit:scripts/deploy-public.sh" > "$runner"
if APEX_DEPLOY_REPO="$repo" APEX_DEPLOY_REF="$commit" bash "$runner" "$host" "$port" 9>&-; then
  mark_update updated "$commit"
  echo "Apex update: $commit is serving on $port"
else
  mark_update failed "$commit"
  echo "Apex update: deployment failed for $commit" >&2
  exit 1
fi
