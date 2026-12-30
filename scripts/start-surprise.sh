#!/usr/bin/env bash
# Run as the game user with Node 22. Pin the entire prebuilt tree in Next.
# No branch, command, port or deployment parameter comes from a browser.
set -euo pipefail
umask 077
revision=b1bfb4fe2fd53a9cd60692747052ab965a8d8c35
repo=${1:?repository}
host=${2:?local IPv4 address}
base="$HOME/.apex-surprise"
url="http://$host:3104"
mux=(tmux -S "$base/mux" -f /dev/null)
get=(curl -q --noproxy '*' -fsS --max-time 2)
die() { echo "$*" >&2; exit 1; }

# Only directories created by this installer may be restarted or retired.
managed() {
  local dir=$1 rev src
  [[ $dir == "$base"/release.???????? && ${dir##*/} =~ ^release\.[a-zA-Z0-9]{8}$ &&
     -d $dir && -O $dir && ! -L $dir && -f $dir/.build && -f $dir/server.cjs &&
     ! -L $dir/.build && ! -L $dir/server.cjs && ! -L $dir/source-revision &&
     ! -L $dir/site && ! -L $dir/site/index.html && -s $dir/site/index.html ]] || return 1
  rev=$(cat "$dir/.build") || return 1
  src=$(cat "$dir/source-revision") || return 1
  [[ $rev =~ ^[0-9a-f]{40}$ && $src =~ ^[0-9a-f]{40}$ &&
     $(git rev-parse --verify "$rev:server.cjs") == "$(git hash-object --no-filters "$dir/server.cjs")" &&
     $(git show "$rev:source-revision") == "$src" ]]
}

running() { "${mux[@]}" has-session -t '=surprise' 2>/dev/null; }
pane() { "${mux[@]}" list-panes -a -F '#{pane_pid}' 2>/dev/null; }
owned() {
  local dir=$1 pid=$2
  [[ $pid =~ ^[1-9][0-9]+$ && $(pane) == "$pid" && -O /proc/$pid &&
     $(readlink "/proc/$pid/cwd") == "$dir" && $(readlink "/proc/$pid/exe") == "$node_exe" &&
     $(tr '\0' '\n' < "/proc/$pid/cmdline") == "$node_bin"$'\n--max-old-space-size=128\nserver.cjs' ]]
}
handles_shutdown() {
  # Never send a signal that would terminate a server lacking the idle guard.
  local mask number
  mask=$(awk '$1=="SigCgt:" {print $2}' "/proc/$1/status") || return 1
  number=$(kill -l USR2) || return 1
  [[ $mask =~ ^[0-9a-fA-F]+$ ]] && (( (16#$mask & (1 << (number - 1))) != 0 ))
}
listener() {
  local sockets
  sockets=$(ss -H -ltnp 'sport = :3104') || return 1
  [[ $sockets != *$'\n'* && $sockets == *" $host:3104 "* && $sockets == *"pid=$1,"* ]]
}
free_port() {
  local sockets
  sockets=$(ss -H -ltn 'sport = :3104') && [[ -z $sockets ]] && ! running
}
wait_free() {
  for _ in {1..30}; do
    if free_port; then return 0; fi
    sleep .1
  done
  return 1
}

ready() {
  local dir=$1 pid=$2 mode=${3:-any}
  running && owned "$dir" "$pid" && listener "$pid" || return 1
  "${get[@]}" --max-filesize 65536 -w '\n%{http_code}' "$url/health" 2>/dev/null |
    "$node_bin" -e '
      const [rev, src, mode] = process.argv.slice(1);
      const body = require("node:fs").readFileSync(0, "utf8");
      if (!body.endsWith("\n200")) process.exit(1);
      const h = JSON.parse(body.slice(0, -4));
      if (h.service !== "surprise" || h.revision !== rev || h.source !== src ||
          ![h.players, h.rooms].every(n => Number.isSafeInteger(n) && n >= 0) ||
          (mode === "idle" && (h.players || h.rooms))) process.exit(1);
    ' "$(cat "$dir/.build")" "$(cat "$dir/source-revision")" "$mode" 2>/dev/null || return 1
  [[ $("${get[@]}" -o /dev/null -w '%{http_code}' "$url/") == 200 ]]
}
launch() {
  local dir=$1
  launched=$(env -i "PATH=$PATH" "HOME=$HOME" "${mux[@]}" new-session -d -P -F '#{pane_pid}' \
    -s surprise -c "$dir" env -i NODE_ENV=production "HOST=$host" PORT=3104 \
    "RELEASE=$(cat "$dir/.build")" "SOURCE=$(cat "$dir/source-revision")" \
    "$node_bin" --max-old-space-size=128 server.cjs 6>&- 7>&-) || return 1
  for _ in {1..32}; do
    sleep .4
    running || return 1
    if ready "$dir" "$launched"; then return 0; fi
  done
  return 1
}

cleanup() {
  set +e
  if [[ -n $stage && $(readlink "$base/current") != "$stage" ]]; then
    # A failed candidate can only own the exact pane we just created.
    if owned "$stage" "$launched"; then "${mux[@]}" kill-session -t '=surprise'; fi
    if $restore && wait_free; then
      echo 'Restoring the previous process.'
      launch "$old" || echo 'Recovery failed. Inspect the private session.' >&2
    fi
    if [[ ! -d /proc/$launched || $(readlink "/proc/$launched/cwd") != "$stage" ]]; then
      rm -rf -- "$stage"
    fi
  fi
  rm -rf -- "$work"
}

install_release() {
  (( EUID != 0 )) || die 'Run as the game user.'
  [[ $revision =~ ^[0-9a-f]{40}$ && ! $revision =~ ^0{40}$ ]] || die 'Missing release pin.'
  [[ $host =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ && $host != 0.0.0.0 ]] || die 'Invalid IPv4.'
  ip -o -4 addr show | awk '{split($4, a, "/"); print a[1]}' | grep -Fx "$host" >/dev/null ||
    die 'Address is not assigned to a local interface.'
  node_bin=$(command -v node)
  node_exe=$(readlink -f "$node_bin")
  command -v tmux >/dev/null
  cd -- "$repo"
  export GIT_TERMINAL_PROMPT=0 GIT_NO_REPLACE_OBJECTS=1
  mkdir -p -- "$base"
  [[ -O $base && ! -L $base ]] || die 'Unexpected deployment directory.'
  [[ ! -L $base/mux && ( ! -e $base/mux || ( -S $base/mux && -O $base/mux ) ) ]] ||
    die 'Unexpected tmux socket.'
  for path in "$base"/{deploy.lock,install.log,deployments.tsv}; do
    [[ ! -L $path && ( ! -e $path || ( -f $path && -O $path ) ) ]] || die 'Unexpected log or lock file.'
  done
  for path in "$base"/{current,previous}; do
    [[ ! -e $path || -L $path ]] || die 'Unexpected release pointer.'
  done
  exec 7>>"$base/deploy.lock"
  flock -n 7 || die 'Another deployment is in progress.'
  exec 6>&1 > "$base/install.log" 2>&1
  trap 'cat "$base/install.log" >&6' EXIT
  date -u
  old=$(readlink "$base/current" || true)
  previous=$(readlink "$base/previous" || true)
  old_pid=
  if [[ -n $old ]]; then managed "$old" || die 'Unverified current release.'; fi
  if running; then
    old_pid=$(pane)
    [[ -n $old ]] || die 'Unrecognized session.'
    ready "$old" "$old_pid" || die 'Unexpected or unhealthy session.'
    if [[ $(cat "$old/.build") == "$revision" ]]; then echo "Already serving $revision"; return; fi
    ready "$old" "$old_pid" idle || die 'A room is still active.'
  else
    free_port || die 'TCP 3104 is occupied.'
  fi

  # Leave headroom for the other games. Never build or install packages here.
  awk '/^MemAvailable:/{ok = ($2 >= 131072)} END {exit !ok}' /proc/meminfo ||
    die 'Less than 128 MiB of memory available.'
  df -Pk "$base" | awk 'NR==2 {ok = ($4 >= 131072)} END {exit !ok}' ||
    die 'Less than 128 MiB of disk space available.'
  if ! git cat-file -e "$revision^{commit}" 2>/dev/null; then
    ref=refs/apex/surprise-web
    timeout 180s git -c gc.auto=0 fetch --quiet --no-tags --no-recurse-submodules \
      origin "refs/heads/surprise-web:$ref" 2>/dev/null || die 'Cannot fetch surprise-web.'
    [[ $(git rev-parse --verify "$ref^{commit}") == "$revision" ]] || die 'Release pin mismatch.'
  fi
  [[ $(git rev-parse --verify "$revision^{commit}") == "$revision" ]] || die 'Not a release commit.'
  bytes=$(git -c core.quotepath=false ls-tree -rl "$revision" | awk '
    { path=$0; sub(/^[^\t]*\t/, "", path)
      if ($1!="100644" || $2!="blob" || (path!="server.cjs" && path!="source-revision" &&
          path !~ /^site\//) || path ~ /(^|\/)\./) bad=1
      total+=$4
    }
    END { if (bad || !NR || NR>4096 || total>134217728) exit 1; print total }') ||
    die 'Unexpected files, modes or size.'
  df -Pk "$base" | awk -v n="$bytes" 'NR==2 {ok = ($4*1024 >= n+67108864)} END {exit !ok}' ||
    die 'Insufficient space to keep rollback files.'

  work=$(mktemp -d "$base/work.XXXXXXXX")
  stage='' launched='' restore=false
  trap 'cleanup; cat "$base/install.log" >&6' EXIT
  stage=$(mktemp -d "$base/release.XXXXXXXX")
  git archive "$revision" site source-revision server.cjs | tar -xf - -C "$stage"
  git -c core.quotepath=false ls-tree -r --name-only "$revision" |
    (cd "$stage" && git hash-object --no-filters --stdin-paths) > "$work/hashes"
  git ls-tree -r "$revision" | awk '{print $3}' | cmp -s - "$work/hashes" ||
    die 'Unpacked files differ from the pinned tree.'
  printf '%s\n' "$revision" > "$stage/.build"
  managed "$stage" || die 'Incomplete or invalid release.'
  "$node_bin" --check "$stage/server.cjs"

  if [[ -n $old_pid ]]; then
    # The server atomically declines SIGUSR2 if a player joined since /health.
    ready "$old" "$old_pid" idle || die 'Room busy or process changed.'
    handles_shutdown "$old_pid" || die 'Server cannot decline shutdown.'
    owned "$old" "$old_pid" || die 'Process changed.'
    kill -USR2 "$old_pid"
    restore=true
    wait_free || die 'Previous server did not release TCP 3104.'
  fi
  free_port || die 'TCP 3104 was claimed during staging.'
  launch "$stage" || die 'Candidate failed its startup checks.'

  retire=
  if [[ -n $old ]]; then
    if [[ $(cat "$old/.build") == "$revision" ]]; then
      retire=$old
    else
      ln -s "$old" "$work/previous"
      mv -Tf -- "$work/previous" "$base/previous"
      retire=$previous
    fi
  fi
  ln -s "$stage" "$work/current"
  mv -Tf -- "$work/current" "$base/current"
  stage=
  {
    if [[ -f $base/deployments.tsv ]]; then tail -n 11 "$base/deployments.tsv"; fi
    printf '%s\t%s\t%s\n' "$(date -u +%FT%TZ)" "$revision" "$(cat "$base/current/source-revision")"
  } > "$work/log"
  mv -f -- "$work/log" "$base/deployments.tsv"
  if [[ -n $retire && $retire != "$(readlink "$base/previous")" ]] && managed "$retire"; then
    rm -rf -- "$retire"
  fi
  echo "Ready at $url/ $revision"
}

install_release
