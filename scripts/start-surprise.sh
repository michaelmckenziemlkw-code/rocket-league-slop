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
          (mode === "boot" && (h.ready !== true || h.selfTest?.clients !== 3 ||
              h.selfTest.sync !== true || h.selfTest.resume !== true)) ||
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

# Boot only reads the local current release. It cannot update a branch, extract
# a release, send a signal, replace an existing listener or change the schedule.
boot_current() {
  local mode=$1 dir pid rev attempt limit=60
  [[ $mode == start || $mode == check ]] || die 'Invalid boot operation.'
  (( EUID != 0 )) || die 'Refusing root.'
  [[ -O $base && -d $base && ! -L $base && -O $base/deploy.lock &&
     -f $base/deploy.lock && ! -L $base/deploy.lock ]] || die 'Unexpected deployment directory.'
  if [[ $mode == check ]]; then
    limit=1
  else
    [[ ! -L $base/boot.log && ( ! -e $base/boot.log || ( -f $base/boot.log && -O $base/boot.log ) ) ]] ||
      die 'Unexpected boot log.'
    exec > "$base/boot.log" 2>&1
    date -u
  fi
  # cron may run before the interface has acquired its address.
  for ((attempt=1;;attempt++)); do
    if ip -o -4 addr show | awk '{split($4,a,"/");print a[1]}' | grep -Fx "$host" >/dev/null &&
       awk '/^MemAvailable:/{ok = ($2 >= 131072)} END {exit !ok}' /proc/meminfo; then
      break
    fi
    (( attempt < limit )) || die 'Local IP or memory unavailable.'
    sleep 3
  done
  exec 7>>"$base/deploy.lock"
  flock -w 60 7 || die 'Another deployment is in progress.'
  [[ ! -L $base/mux && ( ! -e $base/mux || ( -S $base/mux && -O $base/mux ) ) ]] ||
    die 'Unexpected tmux socket.'
  [[ -L $base/current && -O $base/current ]] || die 'Missing local release.'
  cd -- "$repo"
  dir=$(readlink "$base/current")
  node_exe=$(readlink -f "$node_bin")
  [[ -x $node_exe && -x $tmux_bin ]] || die 'Missing Node or tmux.'
  managed "$dir" || die 'Unverified local release.'
  rev=$(cat "$dir/.build")
  [[ $(git rev-parse --verify "$rev^{commit}") == "$rev" ]] || die 'Missing local commit.'
  # Recompute blob IDs locally. Never contact a remote or trust replacement objects.
  local actual expected
  expected=$(git ls-tree -r "$rev" | awk '{print $3}')
  actual=$(git -c core.quotepath=false ls-tree -r --name-only "$rev" |
    (cd "$dir" && git hash-object --no-filters --stdin-paths))
  [[ -n $expected && $expected == "$actual" ]] || die 'Local release content changed.'
  if running; then
    pid=$(pane)
    ready "$dir" "$pid" boot || die 'Unexpected or unhealthy session.'
    echo "Already serving $rev"
    return
  fi
  [[ $mode == start ]] || die 'No running game to verify.'
  free_port || die 'TCP 3104 is occupied.'
  launch "$dir" || die 'Startup failed. Inspect the private session.'
  ready "$dir" "$launched" boot || die 'Startup verification failed.'
  echo "Ready at $url/ $rev"
}

# Save a minimal local runner. Paths are recorded at install time, so neither
# an interactive shell nor nvm, GitHub or another game needs to run at boot.
write_boot() {
  printf '%s\n' '#!/bin/bash' '# Managed startup for surprise on TCP 3104' 'set -euo pipefail' 'umask 077'
  printf '%s\n' 'export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C GIT_TERMINAL_PROMPT=0 GIT_NO_REPLACE_OBJECTS=1 GIT_ALLOW_PROTOCOL='
  printf 'base=%q\nrepo=%q\nhost=%q\nurl=%q\nnode_bin=%q\ntmux_bin=%q\n' \
    "$base" "$repo" "$host" "$url" "$node_bin" "$tmux_bin"
  cat <<'BOOT'
mux=("$tmux_bin" -S "$base/mux" -f /dev/null)
get=(curl -q --noproxy '*' -fsS --max-time 2)
BOOT
  declare -f die managed running pane owned listener free_port ready launch boot_current
  printf '%s\n' "boot_current \"\${1:-start}\""
}

read_table() {
  if ! crontab -l > "$1" 2>"$work/error"; then
    # Distinguish an empty account from a permission or I/O error.
    [[ ! -s $1 && $(cat "$work/error") == "no crontab for $(id -un)" ]] ||
      die 'Cannot safely read the user crontab.'
  fi
}

cron_ready() {
  [[ $(systemctl is-enabled cron.service) == enabled && $(systemctl is-active cron.service) == active ]] ||
    die 'The system cron service must already be enabled and active.'
}

boot_admin() {
  local op=$1 runner="$base/boot.sh" job installed=false
  export LC_ALL=C
  (( EUID != 0 )) || die 'Run as the game user.'
  [[ $HOME =~ ^/[a-zA-Z0-9_./-]+$ && $HOME == "$(realpath "$HOME")" && -O $HOME &&
     -O $base && -d $base && ! -L $base && ! -L $runner && ! -L $base/boot-setup.lock &&
     ( ! -e $base/boot-setup.lock || ( -f $base/boot-setup.lock && -O $base/boot-setup.lock ) ) ]] ||
    die 'Unexpected home, runner or lock.'
  [[ ! -e $runner || ( -O $runner && -f $runner &&
     $(sed -n '2p' "$runner") == '# Managed startup for surprise on TCP 3104' ) ]] ||
    die 'Unexpected startup file.'
  exec 5>>"$base/boot-setup.lock"
  flock -n 5 || die 'Another startup configuration is in progress.'
  work=$(mktemp -d "$base/boot-setup.XXXXXXXX")
  trap 'rm -rf -- "$work"' EXIT
  job="@reboot /usr/bin/env -i HOME=$HOME /bin/bash $runner"
  read_table "$work/before"
  if grep -Fq '.apex-surprise/' "$work/before"; then
    [[ $(grep -Fc '.apex-surprise/' "$work/before") == 1 && $(head -n 1 "$work/before") == "$job" ]] ||
      die 'Conflicting startup entry. Crontab unchanged.'
    installed=true
  fi
  if [[ $op == --disable-boot ]]; then
    if ! $installed; then echo 'Startup already disabled.'; return; fi
    tail -n +2 "$work/before" > "$work/after"
  else
    cron_ready
    [[ $repo == /* && $host =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ && $host != 0.0.0.0 &&
       $(cat "$base/current/.build") == "$revision" ]] || die 'Check the active release and address first.'
    node_bin=$(command -v node)
    tmux_bin=$(command -v tmux)
    [[ $node_bin == /* && $tmux_bin == /* ]] || die 'Missing absolute binary paths.'
    write_boot > "$work/runner"
    chmod 700 "$work/runner"
    /bin/bash -n "$work/runner"
    if [[ $op == --enable-boot ]]; then
      /usr/bin/env -i "HOME=$HOME" /bin/bash "$work/runner" check
      if ! cmp -s "$work/runner" "$runner"; then mv -Tf -- "$work/runner" "$runner"; fi
    else
      $installed || die 'No managed startup entry.'
      cmp -s "$work/runner" "$runner" || die 'Unexpected boot script or tool paths.'
    fi
    [[ $(stat -c '%a' "$runner") == 700 ]] || die 'Unexpected boot permissions.'
    # Put the job before other environment assignments, preserving every
    # existing byte and never copying an interactive environment into cron.
    if $installed; then
      cp "$work/before" "$work/after"
    else
      { printf '%s\n' "$job"; cat "$work/before"; } > "$work/after"
    fi
  fi
  if ! cmp -s "$work/before" "$work/after"; then
    read_table "$work/again"
    cmp -s "$work/before" "$work/again" || die 'Concurrent crontab edit. Aborting.'
    crontab "$work/after"
  fi
  read_table "$work/result"
  cmp -s "$work/after" "$work/result" || die 'Crontab readback failed.'
  if [[ $op == --disable-boot ]]; then echo 'Startup disabled. Live process unchanged.'; return; fi
  cron_ready
  /usr/bin/env -i "HOME=$HOME" /bin/bash "$runner" check
  echo 'Verified cron startup and active game on TCP 3104.'
}

case ${3:-} in
  '') install_release ;;
  --enable-boot|--check-boot|--disable-boot) boot_admin "$3" ;;
  *) die 'Unknown installer option.' ;;
esac
