#!/usr/bin/env bash
# Companion to a browser-triggered public Next update. Never accepts a ref from HTTP.
set -euo pipefail
repo=${1:?repository}
host=${2:?IPv4}
port=${3:?Next port}
[[ $port == 3100 && -n ${APEX_UPDATE_STATE:-} && ${APEX_CHANNEL:-} == apex-next ]] || exit 0

state="$APEX_UPDATE_STATE.genesis"
rev=
phase=fetch
record() {
  local tmp
  tmp=$(mktemp "$state.XXXXXXXX")
  printf '%s\t%s\t%s\n' "$(date +%s)" "$1" "$rev" > "$tmp"
  mv -f -- "$tmp" "$state"
}

# The public deploy lock and the updater lock are different. Serialize both paths.
exec 7>"$state.lock"
flock -n 7 || exit 0
trap 'if (( $? != 0 )); then record "$phase-failed"; fi' EXIT
record "$phase"
cd -- "$repo"
export GIT_TERMINAL_PROMPT=0
ref=refs/apex/genesis-web
timeout 180s git fetch --quiet --no-tags origin "refs/heads/apex-genesis-web:$ref"
rev=$(git rev-parse --verify "$ref^{commit}")

# Art and the client may change independently. Review any changes to the two
# server-side executables in Next before letting a web update run them.
phase=verify
[[ $(git rev-parse "$rev:install.sh") == 7d8e2c548ef95f4632c65b473ed2401f6b9ea7bb ]]
[[ $(git rev-parse "$rev:server.mjs") == 0ba936acb417d780350ea1cb7e015b5b802a7e82 ]]
[[ -z $(git ls-tree -r "$rev" | awk '$1 != "100644" && $1 != "100755" { print $1 }') ]]

phase=install
record "$phase"
git show "$rev:install.sh" | bash -s -- "$rev" "$host" 7>&-
record ready
