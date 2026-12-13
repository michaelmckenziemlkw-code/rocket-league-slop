# Архитектура APEX Genesis

Приложение на JavaScript, Three.js r185 и Vite. Водитель управляет машиной локально в браузере. Веб-сервис раздаёт статические файлы. Установка новой версии — отдельная операция, описанная в [DEPLOYMENT.md](DEPLOYMENT.md).

## Один кадр

1. [main.js](src/main.js) создаёт WebGL 2 с `EXT_color_buffer_float`, загружает ресурсы и собирает сцену. В гараже камерой управляет [camera.js](src/camera.js), в тест-драйве — [session.js](src/drive/session.js).
2. В `requestAnimationFrame` время кадра ограничено сверху 90 мс. Активная сессия опрашивает ввод, накапливает время в [clock.js](src/drive/clock.js) и выполняет нужное число шагов по 1/240 с. Пауза останавливает расчёт. На полосе подвески замедление уменьшает поступающее в накопитель время в четыре раза.
3. [trial.js](src/drive/trial.js) вызывает `tick`, отслеживает границы, результаты и статистику. [motion.js](src/drive/motion.js) интерполирует две соседние позы с учётом перехода угла колеса через полный оборот. [chassis.js](src/drive/chassis.js) перемещает кузов, ступицы и вращающиеся детали Porsche. Модель и камера получают согласованную позу.
4. Изменения позы или сцены вызывают перерисовку. На влажной дороге обновляется отражение, затем кадр проходит обработку в [film.js](src/film.js). Дождь и открытая панель F3 поддерживают непрерывную отрисовку даже при неподвижной камере.

## Где менять код

Все пути в таблице начинаются с `src/`.

| Область | Основные файлы | Проверка или документ |
| --- | --- | --- |
| Динамика и ввод | `drive/gt3.js`, `drive/spec.js`, `drive/powertrain.js`, `drive/brakes.js`, `drive/controls.js`, `drive/balance.js` | [Сценарии и замеры](docs/physics/README.md) |
| Контакт | `drive/suspension.js`, `drive/surface.js`, `drive/static-contact.js`, `drive/tyres.js`, `drive/tyre-heat.js` | [Подвеска](docs/physics/suspension.md), [шины](docs/physics/tyres.md) |
| Участок Spa | `drive/spa-data.js`, `drive/spa.js`, `drive/ribbon.js`, `drive/sector.glsl`, `drive/scenery*.js`, `drive/sector.js`, `drive/sector-hud.js` | [Расчёт и проверка поверхности](docs/spa.md), [окружение](docs/spa-scenery.md), `test/sector.test.js` |
| Испытания и камеры | `drive/session.js`, `drive/trial.js`, `drive/motion.js`, `camera.js` | `test/trial.test.js`, `test/genesis.test.js`, переключение режима и возврат в гараж |
| Геометрия и трасса | `architecture.js`, `track.js`, `landscape.js`, `forest.js`, `drive/course.js`, `drive/skidpad.js`, `drive/bumps.js` | `test/landscape.test.js`, `test/suspension.test.js`, [ориентиры](docs/ART_DIRECTION.md) |
| Свет, материалы и бюджет кадра | `weather.js`, `shadows.js`, `film.js`, `graphics.js`, шейдеры `*.glsl` | `test/shadows.test.js`, `test/graphics.test.js`, [рендеринг](docs/RENDERING.md), [производительность](docs/PERFORMANCE.md) |
| Машины | `garage.js`, `vehicle.js`, `coachwork.js`, `drive/chassis.js`, `assets.js` | `test/garage.test.js`, [лицензии](public/licenses/credits.txt) |
| Интерфейс | `interface.js`, `settings.js`, `style.css`, `drive/panel.js`, `drive/panel.css`, в корне `index.html` | [Визуальная приёмка](docs/QUALITY_CRITERIA.md), управление с клавиатуры и геймпада |
| Звук | `src/audio/` получает телеметрию из сессии после шага физики. `scripts/soundbank.py` готовит звуковой банк | [Микшер и проверка](docs/AUDIO_ENGINE.md) |
| Сеть | Планируемая подсистема | [План сети](docs/MULTIPLAYER.md) |

## Границы и соглашения

- В расчёте используются метры, секунды, радианы, ньютоны. На старте +Z направлено вперёд, +X влево, +Y вверх. `u` и `v` — продольная и боковая скорости в системе автомобиля. Положительное рыскание соответствует левому повороту. Порядок колёс — переднее левое, переднее правое, заднее левое, заднее правое.
- Физика отслеживает центр масс. Для центра модели Porsche используется смещение `offset` на 0,275 м вперёд. Локальные оси GLB остались в исходном масштабе модели (база 2,397 м), физика использует 2,355 м. Наезд на узкий выступ может визуально расходиться с расчётом на несколько сантиметров. При замене машины сверяй и смещение, и координаты осей. Запись в каталоге гаража сама по себе не подключает модель к тест-драйву.
- [profiles.js](src/drive/profiles.js) задаёт неровности и для меша, и для контакта колёс. В Spa координаты, касательные, высоту, поребрики и границы задаёт [spa.js](src/drive/spa.js). Остальные испытания проходят на плоскости. Декоративный рельеф не определяет сцепление или столкновения.
- `localStorage` относится к конкретному origin. Ключи `apex.genesis.graphics.v1`, `apex.genesis.garage.v1` и `apex.genesis.trials.v1` хранят графику, машину с цветами и настройки испытаний. Рекорды разделены по версии физики, режиму, погоде, коробке, ABS, TC и рулю. При изменении сопоставимости результатов проверь `recordKey()` в сессии.
- Ассеты и лицензии хранятся в `public/`. Веб-сборка загружает их по HTTP, автономная встраивает через [standalone.mjs](scripts/standalone.mjs). Упаковщик предполагает один JS и один CSS. При дроблении сборки на части проверь оба способа загрузки.
