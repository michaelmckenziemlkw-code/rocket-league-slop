#!/usr/bin/env bash
# Run as apexgame from the existing repository. The working tree stays untouched.
set -eo pipefail
if (( EUID == 0 )); then echo 'Run as apexgame, not root.' >&2; exit 1; fi
rev=$(git rev-parse --verify "${1:?release commit}^{commit}")
host=${2:?VPS IPv4 is required}
if [[ ! $host =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ || $host == 0.0.0.0 ]]; then
  echo 'Invalid IPv4 address.' >&2
  exit 1
fi
if [[ -f "$HOME/.nvm/nvm.sh" ]]; then
  . "$HOME/.nvm/nvm.sh"
  nvm use 22
fi
set -u
node_bin=$(command -v node)
command -v tmux >/dev/null
base="$HOME/.apex-genesis"
mkdir -p "$base"
exec 8>"$base/deploy.lock"
flock -n 8 || { echo 'Genesis deployment in progress.' >&2; exit 1; }
url="http://$host:3102"
mux=(tmux -L apex-genesis)
running() { "${mux[@]}" has-session -t '=genesis' 2>/dev/null; }
healthy() {
  local data
  data=$(curl --noproxy '*' -fsS --max-time 2 "$url/health" 2>/dev/null) &&
    [[ "$data" == *'"service":"apex-genesis","revision":"'"$1"'"'* ]] &&
    curl --noproxy '*' -fsSI --max-time 2 "$url/" >/dev/null 2>&1
}
start() {
  "${mux[@]}" new-session -d -s genesis -c "$1" "$node_bin" server.mjs "$host" "$2" 8>&-
}
old=$(readlink "$base/current" || true)
previous=
if running; then
  if healthy "$rev"; then echo "Genesis already running at $url/"; exit 0; fi
  if [[ $old != "$base"/release.* || ! -f "$old/.build" ]] || ! healthy "$(cat "$old/.build")"; then
    echo 'Unexpected running session. Stopping deployment without touching it.' >&2
    exit 1
  fi
  previous=$(cat "$old/.build")
fi
echo "Preparing Genesis ${rev:0:8} on $host:3102"
stage=$(mktemp -d "$base/release.XXXXXXXX")
trap 'if [[ -n "$stage" ]]; then rm -rf -- "$stage"; fi' EXIT
git archive "$rev" site server.mjs source-revision | tar -xf - -C "$stage"
"$node_bin" --check "$stage/server.mjs"
printf '%s\n' "$rev" > "$stage/.build"
if [[ -n $previous ]]; then "${mux[@]}" kill-session -t '=genesis'; fi
if start "$stage" "$rev"; then
  for attempt in {1..16}; do
    if running && healthy "$rev"; then
      ln -sfn "$stage" "$base/current"
      stage=
      if [[ $old == "$base"/release.* && -f "$old/.build" ]]; then rm -rf -- "$old"; fi
      echo "Genesis OK  $url/"
      exit 0
    fi
    sleep .5
  done
  if running; then "${mux[@]}" kill-session -t '=genesis'; fi
fi
if [[ -n $previous ]]; then
  start "$old" "$previous"
  echo 'Previous Genesis release restarted.' >&2
fi
echo "Cannot start Genesis. Check the IP and TCP 3102 with ss -ltnp." >&2
exit 1
