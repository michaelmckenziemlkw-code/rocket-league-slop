# APEX · восстановление после выключения VPS

[Карта проекта](../PROJECT_CONTEXT.md) · [Проверка снаружи и штатный выпуск](VPS.md)

## Как устроен VPS

По последним данным владельца у сервера Ubuntu 20.04 x86-64, одна виртуальная CPU, около 1 ГиБ ОЗУ и небольшой диск. Эти параметры могли измениться. Проверь нагрузку и свободное место перед установкой. Amnezia работала в Docker, контейнер `amnezia-awg` на UDP 40009. Игры используют отдельные TCP-порты. Публичный IPv4 при проверке был `91.205.220.52`. Для подключения к играм VPN не требуется. На старых установках мог остаться отдельный игровой процесс на адресе VPN. Различай слушатели по IP и порту.

Игровой пользователь — `apexgame`, репозиторий — `/home/apexgame/rocket-league-slop`. Пути ниже относительно домашнего каталога этого пользователя. Для Node.js 22 загружается `.nvm/nvm.sh`. У VPS свой Git-доступ под `apexgame`, независимый от доступа Codex. Перечень следует из скриптов установки. Проверь фактические процессы перед восстановлением.

| Порт | Запуск | Данные |
| --- | --- | --- |
| 3100 | `tmux`, сессия `apex-public`, `.apex-public/current/server.js` | `.deployment` в текущем релизе. В `.apex-public/` лежат `race-records.json`, `deployments.tsv` и `browser-update.tsv`. |
| 3101 | `tmux`, сессия `apex-net-lab`, `apex-net-lab/server.js` | Состояние двух участников в памяти. |
| 3102 | `tmux -L apex-genesis`, сессия `genesis`, `.apex-genesis/current/server.mjs` | В каталоге релиза лежат `.build`, `source-revision` и `site/`. |
| 3103 | `tmux -L apex-classic`, сессия `classic`, `.apex-classic/<SHA>/server.js` | Отдельный `.apex-classic/race-records.json`. |
| 3104 | `tmux -S "$HOME/.apex-surprise/mux"`, сессия `surprise`, `.apex-surprise/current/server.cjs` | `.build` и `source-revision` в выпуске. Журнал установки `.apex-surprise/install.log`, история `.apex-surprise/deployments.tsv`. Партии в памяти, личная статистика в браузерах. |

Сессии tmux продолжают работать после выхода из SSH. Для 3104 настроен отдельный запуск после загрузки системы. Настройки запуска 3100–3103 не меняли, после перезагрузки проверь каждый порт отдельно. Убедись, что виртуальная машина запущена в панели хостинга и IP сохранился. При смене IP проверь адреса в скриптах, origin для Genesis и адрес проверочного файла переключателя версий.

## Автозапуск 3104

30 декабря 2026 года установщик подтвердил, что `cron.service` включён и работает, перечитал задачу `@reboot` пользователя `apexgame` и проверил локальный скрипт на работающем процессе. Полный цикл выключения и включения проверен на отдельной виртуальной машине. Для штатного запуска на VPS вход по SSH не нужен.

После загрузки проверь [готовность 3104](http://91.205.220.52:3104/health). Скрипт ждёт прежний IPv4 и минимум 128 МиБ доступной памяти до трёх минут. Затем проверяет файлы по локальным объектам Git и запускает `current` в отдельной сессии tmux. Доступ к GitHub, работающая Next и Docker ему не нужны. При занятом чужим процессом порте скрипт останавливается. Задание выполняется при загрузке, постоянного наблюдения за процессом нет.

Если игра не ответила, проверь `~/.apex-surprise/boot.log` под `apexgame`. Файл появляется при попытке запуска и перезаписывается при следующей. При исправных путях и свободном порте отдельно запустить сохранённый выпуск можно командой `/bin/bash "$HOME/.apex-surprise/boot.sh"` под этим же пользователем. Для проверки работающего процесса без запуска добавь аргумент `check`. [Проверка записи cron и отключение](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/surprise/docs/RELEASE.md#автозапуск-3104) описаны отдельно.

## Диагностика без перезапуска

С компьютера владельца при действующем доступе администратора

```bash
ssh root@91.205.220.52
```

Команды ниже выполняются в Bash на самом VPS. Они не меняют конфигурацию. Перед отправкой вывода в чат убери личные сведения и секреты.

```bash
(
  cd /home/apexgame || exit 1
  date -u
  uptime
  uptime -s
  nproc
  free -h
  df -h /
  ip -br -4 addr
  ss -ltnp '( sport = :3100 or sport = :3101 or sport = :3102 or sport = :3103 or sport = :3104 )'
  docker ps --format 'table {{.Names}}\t{{.Ports}}'
  if test -f /etc/cron.d/apex-circuit; then echo 'Найден старый файл cron'; fi
  runuser -u apexgame -- bash <<'APEX'
cd "$HOME" || exit 1
tmux list-sessions
tmux -L apex-genesis list-sessions
tmux -L apex-classic list-sessions
tmux -S "$HOME/.apex-surprise/mux" list-sessions
systemctl is-enabled cron.service
systemctl is-active cron.service
crontab -l | grep -Fx "@reboot /usr/bin/env -i HOME=$HOME /bin/bash $HOME/.apex-surprise/boot.sh"
if test -r .apex-surprise/boot.log; then tail -n 8 .apex-surprise/boot.log; fi
readlink -f .apex-surprise/current
cat .apex-surprise/current/.build .apex-surprise/current/source-revision
readlink -f .apex-public/current
readlink -f .apex-genesis/current
cat .apex-public/current/.deployment .apex-public/current/release-channel
cat .apex-genesis/current/.build .apex-genesis/current/source-revision
tail -n 1 .apex-public/browser-update.tsv .apex-public/browser-update.tsv.genesis
APEX
  for path in 3100/api/session 3101/health 3102/health 3103/api/session 3104/health; do
    printf '\n%s\n' "$path"
    curl --noproxy '*' -fsS --max-time 4 "http://91.205.220.52:$path"
    printf '\n'
  done
)
```

Если SSH недоступен, после проверки адреса и состояния VPS используй web-консоль хостинга. Если SSH работает и локальные HTTP-проверки успешны, а снаружи ошибка, проверь правила входящих TCP-подключений у провайдера и на VPS. Не отключай целиком файрвол и не перезапускай Docker или VPN ради диагностики.

## Запустить сохранённые версии на пяти портах

Если проблема только на 3104, используй [отдельный запуск](#автозапуск-3104). Следующий блок нужен при восстановлении нескольких служб. Он сохраняет запись cron для 3104. Блок рассчитан на существующую установку с прежним IP и скриптами из проверенной ревизии Next `2ad4a72`. В нём нет переключения рабочей ветки. Сначала используется локальный коммит, при его отсутствии Git пытается получить историю Next. Первый скрипт запускает сохранённые версии на 3100–3102 и пропускает занятые порты. Второй проверяет и запускает Classic отдельно. Третий запускает свою сборку на 3104, если сохранённая привязка не поменялась. При более свежем выпуске 3104 используй его [инструкции восстановления](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/surprise/docs/RELEASE.md). Если каталога Classic нет, он скачает npm-зависимости и соберёт её из закреплённого коммита. Учитывай объём свободного диска.

[Код для 3100–3102](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/2ad4a726354fd03a269dc5232091825ac968142f/apex-restart.sh) · [Код для 3103](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/2ad4a726354fd03a269dc5232091825ac968142f/scripts/start-classic.sh) · [Код для 3104](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/2ad4a726354fd03a269dc5232091825ac968142f/scripts/start-surprise.sh)

Один блок для вставки под root после сверки адреса и путей. Идентификаторы файлов закреплены, так как первый скрипт вызывает `runuser` с правами администратора. При несовпадении остановись и проверь содержимое.

```bash
(
  set -eo pipefail
  cd /home/apexgame/rocket-league-slop
  rev=2ad4a726354fd03a269dc5232091825ac968142f
  if ! runuser -u apexgame -- git cat-file -e "$rev^{commit}" 2>/dev/null; then
    runuser -u apexgame -- env GIT_TERMINAL_PROMPT=0 git fetch --no-tags origin apex-next
  fi
  file=$(mktemp)
  trap 'rm -f -- "$file"' EXIT
  runuser -u apexgame -- git show "$rev:apex-restart.sh" > "$file"
  test "$(git hash-object --no-filters "$file")" = 5f602f3a96846508000cde5aa723644206889905
  bash "$file"
  runuser -u apexgame -- bash -eo pipefail -s -- "$rev" <<'APEX'
rev=$1
. "$HOME/.nvm/nvm.sh"
nvm use 22
test "$(git rev-parse "$rev:scripts/start-classic.sh")" = 5bd86bafb42f1143e1abbd96b69b0c88bd79eb3d
git show "$rev:scripts/start-classic.sh" | bash -s -- "$PWD" 91.205.220.52
test "$(git rev-parse "$rev:scripts/start-surprise.sh")" = fd0b35b6805535230f6cdf0fcbc8cc65454c0a36
web=b1bfb4fe2fd53a9cd60692747052ab965a8d8c35
if [ -f "$HOME/.apex-surprise/current/.build" ] && [ "$(cat "$HOME/.apex-surprise/current/.build")" = "$web" ]; then
  git show "$rev:scripts/start-surprise.sh" | bash -s -- "$PWD" 91.205.220.52
else
  echo 'Проверь сохранённый выпуск 3104 и привязку в установщике. Запуск 3104 пропущен.'
fi
APEX
  curl --noproxy '*' -fsS --max-time 5 http://91.205.220.52:3103/api/session
  echo
  curl --noproxy '*' -fsS --max-time 5 http://91.205.220.52:3104/health
  echo
)
```

Повтори [проверки снаружи](VPS.md). Сессия с известным именем или занятый порт могут принадлежать зависшему или другому процессу. При ошибке выясни, что слушает порт. Не завершай все процессы Node.js. Если отсутствуют файлы 3100–3102, простого перезапуска недостаточно.

## Если нужен ремонт установки

- **Git.** Проверь доступ без запроса пароля из каталога клона командой `runuser -u apexgame -- env GIT_TERMINAL_PROMPT=0 git ls-remote origin refs/heads/apex-next refs/heads/apex-genesis-web`. Проверь доступ на чтение к нужным веткам. Не пересылай токены и не публикуй URL с паролем.
- **Next.** Для восстановления отсутствующего релиза выбери подтверждённый коммит и проверь его `scripts/deploy-public.sh`. Полная установка из рабочей копии именно Next под apexgame с активным Node.js 22 выполняется командой `bash scripts/deploy-public.sh 91.205.220.52 3100`. Установщик по умолчанию берёт HEAD своего каталога. Не запускай её из случайной ветки. Она может прервать общий заезд. Старая команда `/usr/local/bin/apex-auto-update` может отсутствовать или быть другой версии. Её ручной вызов не воспроизводит все переменные браузерной установки.
- **Genesis.** Если Next доступна и текущий SHA совпал с её веткой, штатная проверка в Next запускает синхронизацию Genesis. При расхождении SHA сначала сверь правила в [VPS.md](VPS.md). Для отдельного ручного восстановления см. [инструкцию веб-ветки](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-genesis-web/README.md).
- **Игра на 3104.** При активной Next сравни её работающий SHA с `origin/apex-next`. Если работает ускоренный путь, проверка обновления из браузера поднимет закреплённый выпуск на свободном порте. Если SHA совпадают, кнопка проверяет только Genesis. Для запуска вручную и возврата к предыдущей сборке см. [инструкцию](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/surprise/docs/RELEASE.md).
- **Net Lab.** Восстанови каталог из проверенного коммита ветки `net-lab` и поддерева `net-lab/`. Проверь `package-lock.json`, установи зависимости и выполни тесты под apexgame. Затем используй блок запуска.
- **HTTP работает, игрок не подключается.** Проверь вкладку Network → WS → `/ws`, HTTP 101 и первое сообщение. В Next ожидается `hello`, в Classic — `welcome`. Повтори проверку на двух реальных устройствах. Облачный шлюз ранее возвращал 403 на WebSocket даже при доступных HTTP-страницах. Это ограничивает выводы удалённого теста. Проверка страниц не подтверждает совместный заезд.
- **Нагрузка.** Для оценки запусти `vmstat 1 11` и `ps -eo pid,user,comm,%cpu,%mem --sort=-%cpu | head -n 16`. Сопоставь результаты со временем задержек, серверными измерениями и отчётами обоих клиентов. Сохрани рекорды, данные развёртывания и используемые каталоги релизов. Для экономии ресурсов Genesis собирается в среде разработки.
