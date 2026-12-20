#!/usr/bin/env bash
# Подключение с компьютера — ssh root@91.205.220.52
# Вставьте весь файл в Bash на VPS под root.
(
cd /home/apexgame || exit 1

echo "=== Проверка сервера ==="
uptime -s
ip -br -4 addr
ss -ltnp '( sport = :3100 or sport = :3101 or sport = :3102 )'
runuser -u apexgame -- bash <<'APEX'
set -e
host=91.205.220.52
if ! ip -o -4 addr show | awk '{print $4}' | cut -d/ -f1 | grep -Fxq "$host"; then
  echo "IP $host отсутствует на VPS. Запуск отменён, проверь адрес в панели хостинга."
  exit 1
fi
cd "$HOME"
. "$HOME/.nvm/nvm.sh"
nvm use 22
node_bin=$(command -v node)
command -v tmux >/dev/null
free_port() {
  local sockets
  sockets=$(ss -H -ltn "sport = :$1") || return 1
  if [[ -n "$sockets" ]]; then echo "Порт $1 занят. Пропускаю запуск."; return 1; fi
}

echo "=== Запуск Apex Next ==="
base="$HOME/.apex-public"
dir="$base/current"
if free_port 3100 && ! tmux has-session -t '=apex-public' 2>/dev/null; then
  if [[ -s "$dir/.deployment" && -f "$dir/server.js" && -f "$dir/dist/index.html" ]] && read -r sha stamp < "$dir/.deployment"; then
    tmux new-session -d -s apex-public -c "$dir" env "HOST=$host" PORT=3100 "APEX_BUILD=$sha" "APEX_DEPLOYED_AT=$stamp" "APEX_DEPLOY_HISTORY=$base/deployments.tsv" "APEX_RACE_RECORDS_PATH=$base/race-records.json" "APEX_BROWSER_UPDATE_REPO=$HOME/rocket-league-slop" "APEX_BROWSER_UPDATE_STATE=$base/browser-update.tsv" "$node_bin" server.js
  else
    echo 'Не нашёл установленную игру на 3100.'
  fi
fi

echo "=== Запуск Apex Genesis ==="
dir="$HOME/.apex-genesis/current"
if free_port 3102 && ! tmux -L apex-genesis has-session -t '=genesis' 2>/dev/null; then
  if [[ -s "$dir/.build" && -f "$dir/server.mjs" && -f "$dir/site/index.html" ]]; then
    tmux -L apex-genesis new-session -d -s genesis -c "$dir" "$node_bin" server.mjs "$host" "$(cat "$dir/.build")"
  else
    echo 'Не нашёл установленную Genesis.'
  fi
fi

echo "=== Запуск сетевого стенда ==="
dir="$HOME/apex-net-lab"
if free_port 3101 && ! tmux has-session -t '=apex-net-lab' 2>/dev/null; then
  if [[ -f "$dir/server.js" && -d "$dir/node_modules/ws" ]]; then
    tmux new-session -d -s apex-net-lab -c "$dir" env "HOST=$host" PORT=3101 "$node_bin" server.js
  else
    echo 'Не нашёл установленный стенд.'
  fi
fi
sleep 3

echo "=== Проверка доступности ==="
for port in 3100 3101 3102; do
  curl --noproxy '*' -sS --max-time 5 -o /dev/null -w "http://$host:$port/   HTTP %{http_code}\n" "http://$host:$port/" || true
done
echo "=== Версия Genesis ==="
curl --noproxy '*' -sS --max-time 5 "http://$host:3102/health" || true
echo
APEX
)
