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
old_release=$(readlink "$current" || true)
release=$(mktemp -d "$releases/release.XXXXXXXX")
keep_release=false
trap 'if ! $keep_release; then rm -rf -- "$release"; fi' EXIT

git -C "$repo" archive "$commit" | tar -x -C "$release"
(
  cd -- "$release"
  npm ci
  npm run build
)

if tmux has-session -t "=$session" 2>/dev/null; then
  tmux kill-session -t "=$session"
fi
tmux new-session -d -s "$session" -c "$release" \
  env "HOST=$host" "PORT=$port" "APEX_BUILD=$commit" "$node_bin" server.js

for attempt in {1..12}; do
  if tmux has-session -t "=$session" 2>/dev/null &&
      response=$(curl --noproxy '*' -fsS --max-time 2 "http://$host:$port/api/session" 2>/dev/null) &&
      [[ "$response" == *"$build_marker"* ]]; then
    echo "$response"
    keep_release=true
    ln -sfn -- "$release" "$current"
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
