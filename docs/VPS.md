# APEX · как проверить и выпустить игру

[Карта проекта](../PROJECT_CONTEXT.md) · [Код и локальные тесты](ARCHITECTURE.md) · [Восстановление по SSH](RECOVERY.md)

## 1. Сначала проверить без изменений

Запусти в Bash из корня клона. Нужны Git, curl и доступ к репозиторию. Этот блок запрашивает только чтение. Он не подключает игрока к гонке.

```bash
(
  ip=91.205.220.52
  git ls-remote origin refs/heads/main refs/heads/apex-next refs/heads/net-lab refs/heads/apex-genesis refs/heads/apex-genesis-web refs/heads/surprise refs/heads/surprise-web refs/tags/apex-classic
  for route in 3100/api/session 3100/api/version 3100/api/update 3101/health 3102/health 3103/api/session 3104/health; do
    printf '\n%s\n' "$route"
    curl -fsS --connect-timeout 5 --max-time 12 "http://$ip:$route" || echo 'Нет успешного ответа'
    printf '\n'
  done
  for port in 3100 3101 3102 3103 3104; do
    curl -sS --max-time 12 -o /dev/null -w "%{url_effective} HTTP %{http_code}\n" "http://$ip:$port/"
  done
)
```

- **3100.** В [версии сервера](http://91.205.220.52:3100/version) или `/api/version` проверь `channel`, `build`, `deployedAt`, `history`. В `/api/session` есть протокол, трасса, режим, игроки и боты. Перед перезапуском учитывай активные заезды. Для диагностики обновления читай GET `/api/update`. Ответ `updated` не гарантирует, что сменился процесс.
- **3101.** В `/health` проверь число игроков, `tickHz`, `snapshotHz`, задержку цикла и загрузку. У простаивающего экземпляра данные цикла могут быть пустыми. Версия сервера в ответе отсутствует. Клиент сверяется с `origin/net-lab:net-lab/` по файлам `index.html` (URL `/`), `client.js`, `shared.js`, `smoothing.js`, `style.css`.
- **3102.** `service` должен быть `apex-genesis`. Поле `revision` указывает на веб-коммит, `source` на коммит игры. Проверь файл `source-revision` именно у этой веб-ревизии. Вершина ветки исходников может отличаться из-за документации.
- **3103.** Поле `build` должно совпасть с коммитом тега `apex-classic`. Установка берёт точный SHA из [start-classic.sh](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-next/scripts/start-classic.sh). Смена `main` эту комнату не обновляет.
- **3104.** В [статусе](http://91.205.220.52:3104/health) проверь `service=surprise`, `ready=true`, версию, `revision` и `source`. В `selfTest` результат встроенного испытания с тремя клиентами WebSocket. В `boot` характеристики машины в момент запуска. Перед обновлением убедись, что комнаты, игроки и транспорты отсутствуют.

После [получения всех веток](../PROJECT_CONTEXT.md) можно дополнительно сверить ответы с локальными объектами Git. Если коммит не найден, проверь глубину клона и актуальность ссылок. Сравнение ниже относится к конфигурации с Next на 3100.

```bash
(
  set -eo pipefail
  field() {
    curl -fsS --max-time 12 "http://91.205.220.52:$1" |
      node -e 'const s=JSON.parse(require("fs").readFileSync(0,"utf8"))[process.argv[1]]; if(typeof s!=="string"||!/^[a-f0-9]{40}$/.test(s)) process.exit(1); console.log(s)' "$2"
  }
  active=$(field 3100/api/session build)
  git diff --stat "$active" origin/apex-next
  revision=$(field 3102/health revision)
  source=$(field 3102/health source)
  test "$(git show "$revision:source-revision")" = "$source"
  git diff --stat "$source" origin/apex-genesis
  git rev-parse "$revision:install.sh" "$revision:server.mjs"
  classic=$(field 3103/api/session build)
  test "$classic" = "$(git rev-parse 'refs/tags/apex-classic^{commit}')"
  web=$(field 3104/health revision)
  source=$(field 3104/health source)
  test "$(git show "$web:source-revision")" = "$source"
  test "$(git show origin/apex-next:scripts/start-surprise.sh | sed -n 's/^revision=//p')" = "$web"
  git diff --stat "$source" origin/surprise
  echo 'Сверены ревизии Genesis, игры на 3104 и тег Classic'
)
```

## 2. Выбрать путь выпуска

Публикация в GitHub оставляет работающие процессы на месте. В проекте отказались от планового опроса раз в пять минут. Наличие старой задачи обновления в `/etc/cron.d/apex-circuit` можно проверить по SSH. Запись `@reboot` для 3104 запускает локальную игру при загрузке системы и не опрашивает GitHub. **Кнопка «Проверить обновления» запускает установку.** Используй её в рамках задачи на выпуск. Для правок только Markdown достаточно GitHub.

### Основная игра Next на 3100

1. Убедись, что работа основана на актуальной `apex-next`, а `channel` в API равен `apex-next`. Замена канала и обычное обновление — разные операции. Сверь изменения, запусти локальные тесты из [карты кода](ARCHITECTURE.md). Проверь браузер, WebSocket и целевой сценарий.
2. Зафиксируй только нужные файлы. Сверь `git status -sb`, `git diff --check`, `git rev-parse HEAD`. После проверки отправь `git push origin HEAD:apex-next`. При конфликте получи изменения коллег, интегрируй и проверь заново.
3. Открой [Next](http://91.205.220.52:3100/) и выбери **Q → Сеть → Проверить обновления**. Для браузерной автоматизации используй этот же адрес и кнопку `#check-update` внутри меню. Установленный сервер принимает POST без тела на `/api/update` со своей страницы. Введение кода для обычной проверки не требуется.
4. Наблюдай за GET `/api/update`. Возможны `checking`, `deploying`, `current`, `updated`, `busy`, `cooldown`, `failed` и `unavailable`. При ограничении подожди `retryAfter` секунд. Не запускай обновления параллельно. Краткая потеря связи при замене процесса возможна.
5. Сверь полученный после установки `build` с целевым коммитом. При изменениях самой игры ожидается новый SHA. При отличии посмотри `git diff --stat` между коммитами и правила ниже. После полной замены обнови вкладки, проверь лобби и повторный вход. Проверь также зависимые службы на 3102–3104, особенно при сохранении прежнего SHA Next.

### Почему Git и запущенный сервер иногда показывают разные SHA

В [Next](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/tree/apex-next) запрос обрабатывают `server.js` и `src/browser-updates.js` **установленной** версии. Её [auto-update.sh](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-next/scripts/auto-update.sh) блокирует параллельную установку, получает выбранную ветку в `refs/apex/auto-update` и сравнивает её с `/api/session`. Рабочая ветка основного клона на VPS остаётся на месте.

| Условие для запроса из публичной Next | Что делает код на дату проверки |
| --- | --- |
| SHA совпал | При наличии состояния браузерного обновления вызывается синхронизация Genesis. Новый `deploy-public.sh` не запускается. Этот путь не восстанавливает Classic и игру на 3104. |
| SHA отличается, разница только в `README.md`, `apex-restart.sh`, `scripts/deploy-public.sh`, `scripts/start-classic.sh`, `scripts/start-surprise.sh` или их подмножестве | [deploy-public.sh из полученного коммита](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-next/scripts/deploy-public.sh) проверяет Classic, вызывает установщик 3104 и выходит. Next сохраняет прежний SHA и игроков. Этот путь пропускает Genesis. |
| Другие изменения в `apex-next`, включая новые пути документов | Создаётся отдельный релиз через `git archive`, `npm ci`, `npm run build` и `node --test`. После сборки заменяется сессия Next, проверяется SHA, переключается `current`, затем вызываются установщики Classic, игры на 3104 и Genesis. |

Ускоренная проверка действует для публичной Next на 3100 с переменными браузерного обновления. Установка по SSH может пойти другим путём. Если новый процесс не отвечает, установщик пытается вернуть предыдущий релиз. После успешной замены прежний каталог удаляется. Ошибка отдельной игры не откатывает успешно запущенную Next. Для возврата уже принятого релиза проверь и опубликуй новый исправляющий коммит, сохраняющий историю.

### Genesis на 3102

1. Следуй [DEPLOYMENT.md](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-genesis/DEPLOYMENT.md). Отправь проверенный исходный коммит в `apex-genesis`. Из его чистой копии собери `npm run pack`, проверь HTTP и автономный HTML. В отдельной рабочей копии `apex-genesis-web` замени `site/` содержимым `dist/`, запиши полный SHA исходников в `source-revision`. Сверь `diff -qr`, отправь веб-коммит и запомни оба SHA.
2. В [гараже](http://91.205.220.52:3102/) выбери **G → Проверить обновления → Открыть обновление**. Это штатный отдельный путь для Genesis, в том числе когда обновление Next пропустило её. Кнопка скрыта в автономном HTML и на обычном локальном сервере.
3. [Клиент](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-genesis/src/update.js) обращается с 3102 к `/api/genesis` на 3100. Обработчик разрешает только заданный адрес Genesis и методы GET/POST без тела. Нужен работающий Next. [sync-genesis.sh](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-next/scripts/sync-genesis.sh) сверяет идентификаторы Git-объектов `install.sh` и `server.mjs`, а также типы файлов веб-ветки. Не отключай проверки. Изменения серверных файлов сначала требуют проверки и согласованной установки совместимого Next.
4. [Установщик](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-genesis-web/install.sh) распаковывает готовые файлы в отдельный каталог. После проверки процесса и HTTP он обновляет `current`. При неудаче пытается восстановить прежнюю работающую сборку. Сопоставь оба поля `/health` с целевыми SHA, проверь версию по **G**, старт по **T**, движение и возврат в гараж. Загрузка HTML сама по себе не проверяет модели и шейдеры.

### Игра на 3104

1. Разрабатывай в [surprise](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/tree/surprise). После тестов собери через Node 22 из чистого архива проверенного коммита. В [surprise-web](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/tree/surprise-web) входят только `server.cjs`, `site/` и `source-revision` с полным SHA исходников. Сборку для автоматизации из `out/` не публикуй.
2. Установщик [scripts/start-surprise.sh](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/apex-next/scripts/start-surprise.sh) берёт точный SHA веб-коммита из параметра `revision` в самом файле. Проверь код и закрепи SHA в `apex-next`. Клиент не может передать команду или выбрать ветку. Сверь изменения Next со списком выше и выпусти её штатной кнопкой. Сама по себе отправка веб-сборки установку не запускает.
3. Подробные команды есть в [порядке выпуска](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/surprise/docs/RELEASE.md). Установщик проверяет порт, память, диск, Git-дерево, владельца процесса и оба HTTP-ответа. При первом запуске и обновлениях в `/health` должны совпасть обе ревизии. Для внешней проверки из исходников служит `node scripts/check-live.mjs "$web"` с полным SHA веб-коммита. Проверка `node scripts/public.mjs --vps` создаёт настоящую комнату трёх клиентов на 3104. Применяй её только при согласованном испытании.

[Автозапуск 3104](RECOVERY.md#автозапуск-3104) включён 30 декабря 2026 года. Разовый выпуск [`8e3c40a`](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/commit/8e3c40a6ed9e318a49ff486a20d77efd39bcb0b0) через кнопку Next выполнил только настройку и проверку автозапуска, пропустив установщики игр. Коммит [`7e9966f`](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/commit/7e9966fd172117098a4cd1788a865c183fd65aec) вернул прежний `scripts/deploy-public.sh`. Обычное обновление не меняет crontab. Не разворачивай разовую ревизию повторно. При смене IP, путей к Node.js, tmux или репозиторию проверь сохранённый скрипт запуска.

### Classic на 3103 и стенд на 3101

- Для возврата исходной Classic используй [восстановление отдельной службы](RECOVERY.md). На 3103 API браузерного обновления отключён. Переключение 3100 на `main` заменяет общую игру для всех и отключает встроенный путь обновления Genesis. Для смены редакции на 3100 предусмотрен одноразовый код. Не передавай секреты по открытому HTTP.
- Net Lab обновляется отдельно по SSH из подкаталога `net-lab/` ветки `net-lab`. В [README стенда](https://github.com/michaelmckenziemlkw-code/rocket-league-slop/blob/net-lab/net-lab/README.md) описаны тесты. Подготовь архив выбранного коммита в отдельном каталоге, выполни `npm ci` и `npm test`, проверь на loopback со свободным портом. При согласованной замене сохрани прежний каталог для отката и путь `~/apex-net-lab` для восстановления. Проверь `/health` и два клиента. У него нет автоматического выпуска через Next.

## 3. Если нужна ещё одна игра

Отдельная ветка с исходниками, независимые каталог, процесс, данные и порт позволяют сохранить остальные игры. Для статического клиента можно взять за образец Genesis. Для совместной игры нужны сервер комнаты и обмен сообщениями, пример есть в Net Lab. Выбери порт после проверки слушателей и настроек провайдера. `preview` текущего установщика использует одну общую сессию `apex-preview` и подходит для временной проверки совместимой сборки. Порты 3100–3104 заняты играми. Проверь отдельный свободный порт, например 3105.

Для автоматической доставки новой игры заранее спроектируй проверяемый установщик с фиксированным источником, блокировкой, проверкой версии, сохранением данных и возвратом при ошибке. Любая новая интеграция с 3100 требует отдельной проверки. Если изменить произвольный путь Next, его штатная установка может разорвать активные соединения. Не передавай имя ветки, команды оболочки или произвольные пути из браузера на выполнение. Для двух компьютеров и телефона проверь повторное подключение, отзывчивость при задержке, управление касанием и нагрузку при одновременной игре.
