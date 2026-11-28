#!/usr/bin/env bash
set -euo pipefail

host=${1:?Usage: bash scripts/auto-update.sh VPS_IPV4 [PORT]}
port=${2:-3100}
repo=${APEX_DEPLOY_REPO:-$HOME/rocket-league-slop}
export GIT_TERMINAL_PROMPT=0

git_dir=$(git -C "$repo" rev-parse --absolute-git-dir)
exec 9>"$git_dir/apex-auto-update.lock"
flock -n 9 || exit 0

# Keep the deployment target independent of the working branch and FETCH_HEAD.
ref=refs/apex/auto-update
if ! timeout 60s git -C "$repo" fetch --quiet --no-tags origin "+refs/heads/main:$ref" 2>/dev/null; then
  echo 'Apex update: cannot fetch main from GitHub. Check access as apexgame.' >&2
  exit 1
fi
commit=$(git -C "$repo" rev-parse --verify "$ref^{commit}")
if status=$(curl --noproxy '*' -fsS --max-time 3 "http://$host:$port/api/session" 2>/dev/null) &&
    [[ "$status" == *'"build":"'"$commit"'"'* ]]; then
  exit 0
fi

echo "Apex update: deploying $commit to $host:$port"
runner=$(mktemp)
trap 'rm -f -- "$runner"' EXIT
git -C "$repo" show "$commit:scripts/deploy-public.sh" > "$runner"
if APEX_DEPLOY_REPO="$repo" APEX_DEPLOY_REF="$commit" bash "$runner" "$host" "$port" 9>&-; then
  echo "Apex update: $commit is serving on $port"
else
  echo "Apex update: deployment failed for $commit" >&2
  exit 1
fi
