import '@fontsource-variable/roboto-condensed';
import '@fontsource-variable/roboto-mono';
import './style.css';
import flagIcon from 'lucide/icons/flag.svg?raw';
import checkIcon from 'lucide/icons/check.svg?raw';
import targetIcon from 'lucide/icons/target.svg?raw';
import videoIcon from 'lucide/icons/video.svg?raw';
import expandIcon from 'lucide/icons/maximize.svg?raw';
import collapseIcon from 'lucide/icons/minimize.svg?raw';
import rotateIcon from 'lucide/icons/rotate-ccw.svg?raw';
import pauseIcon from 'lucide/icons/pause.svg?raw';
import playIcon from 'lucide/icons/play.svg?raw';
import mapPinIcon from 'lucide/icons/map-pin.svg?raw';
import arrowIcon from 'lucide/icons/arrow-up-right.svg?raw';
import gaugeIcon from 'lucide/icons/gauge.svg?raw';
import circleIcon from 'lucide/icons/circle-dot.svg?raw';
import wheelIcon from 'lucide/icons/disc-3.svg?raw';
import volumeIcon from 'lucide/icons/volume-2.svg?raw';
import muteIcon from 'lucide/icons/volume-x.svg?raw';
import gamepadIcon from 'lucide/icons/gamepad-2.svg?raw';
import mountainIcon from 'lucide/icons/mountain.svg?raw';
import leftIcon from 'lucide/icons/chevron-left.svg?raw';
import rightIcon from 'lucide/icons/chevron-right.svg?raw';
import { cars, compounds, maxSteerAngle, stepTime, Vehicle } from './physics.js';
import { course, finish, finishOffset, lapLength, nearest, samples, selectTrack, start, trackBounds, trackId, tracks } from './course.js';
import { carImages, createView } from './scene.js';
import { difficultyOptions, sampleDelta } from './rival.js';
import { RaceAudio } from './audio.js';
import { GamepadInput } from './gamepad.js';
import { actions, Bindings, steeringCurve } from './bindings.js';
import { drivingMode, modes, selectMode } from './arcade.js';
import { OnlineSession } from './online.js';
import { gridSpawn, neutralInput, raceCountdownMs } from './network-state.js';
import { enableHudPositioning } from './hud-position.js';
import { SpinDetector } from './spin-detector.js';
import { driverName, nicknameLength, normalizeNickname } from './nickname.js';

const app = document.querySelector('#app');
const autoOnline = document.querySelector('meta[name="apex-online"]')?.content === 'same-origin';
const clientBuild = document.querySelector('meta[name="apex-client-build"]')?.content;
const icon = (svg) => svg.replace('<svg', '<svg aria-hidden="true"');
const apexMark = '<svg class="apex-mark" aria-hidden="true" viewBox="0 0 35 31"><path fill="currentColor" d="M0 28 15.7 2h8.4L8.4 28zm14 0 8.1-13.4L30.3 28zM24.2 4l10.4 18.2h-7.3l-6.8-12z"/></svg>';
let projectMap;
function updateProjection() {
  const [minX, maxX, minZ, maxZ] = trackBounds;
  const scale = Math.min(105 / (maxX - minX), 91 / (maxZ - minZ));
  projectMap = (x, z) => [58 + (x - (minX + maxX) / 2) * scale, 52 + (z - (minZ + maxZ) / 2) * scale];
}
updateProjection();
const trackMap = (x, z) => projectMap(x, z);
const trackPath = () => samples.filter((_, i) => i % (trackId === 'spa' ? 9 : 4) === 0).map(({ x, z }, i) =>
  `${i ? 'L' : 'M'}${trackMap(x, z).map(p => p.toFixed(1)).join(' ')}`).join(' ') + 'Z';
const lapDistance = () => (lapLength / 1000).toFixed(2).replace('.', ',') + ' км';
const botLevels = ['easy', 'medium', 'hard'];
let botCar = cars.length - 1;
let botLevel = 'medium';
const minimapControls = [
  { key: 'minimapWindowed', label: 'Размер в окне', min: 60, max: 300, initial: 100, property: '--minimap-windowed' },
  { key: 'minimapFullscreen', label: 'Размер на весь экран', min: 60, max: 300, initial: 100, property: '--minimap-fullscreen' },
  { key: 'minimapTransparency', label: 'Прозрачность фона', min: 0, max: 100, initial: 0, property: '--minimap-background-opacity' },
];
const playerSettingsKey = 'apex-player-settings';

function readPlayerSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(playerSettingsKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
  } catch { /* Session only */ }
  return {};
}

function savePlayerSettings(patch) {
  try { localStorage.setItem(playerSettingsKey, JSON.stringify({ ...readPlayerSettings(), ...patch })); }
  catch { /* Session only */ }
}

const playerSettings = readPlayerSettings();

app.innerHTML = `
<header class="topbar">
  <div class="topbar-inner">
    <div class="wordmark">${apexMark}<span>APEX<span class="brand-accent">/</span>CIRCUIT</span></div>
    <div class="top-mode">${icon(targetIcon)} <span>СИМУЛЯТОР КОЛЬЦЕВЫХ ГОНОК</span></div>
    <div class="live-label"><span></span> СИСТЕМА ГОТОВА</div>
  </div>
</header>
<main class="shell">
  <div class="page-heading">
    <div>
      <div class="eyebrow heading-kicker">${icon(flagIcon)} <span id="race-type">ЗАЕЗД НА ВРЕМЯ</span></div>
      <h1 id="track-title">BLACKRIDGE<span> CIRCUIT</span></h1>
      <div class="track-facts">${icon(mapPinIcon)} <span id="track-description">Горная трасса</span> <b></b> <span id="track-distance">${lapDistance()}</span> <b></b> Сухой асфальт</div>
    </div>
    <button class="primary" id="start" type="button">${icon(playIcon)} <span>НАЧАТЬ ЗАЕЗД</span> ${icon(arrowIcon)}</button>
  </div>
  <div class="dashboard">
    <section class="main-column" aria-label="Трасса и телеметрия">
      <div class="viewport" id="viewport">
        <canvas id="track" aria-label="Трёхмерный вид трассы Blackridge"></canvas>
        <div class="vignette"></div>
        <div class="driver-labels" id="driver-labels" aria-hidden="true"></div>
        <div class="hud-top">
          <div class="lap-summary">
            <div class="lap-clock">
              <div><span class="eyebrow">КРУГ <b id="lap">01</b></span><strong id="time">00:00.000</strong></div>
              <div class="best"><span class="eyebrow">ЛИЧНЫЙ</span><strong id="best">—</strong></div>
            </div>
            <div class="track-record">
              <span class="eyebrow">РЕКОРД ТРАССЫ</span>
              <strong id="track-record-time">—</strong><bdi id="track-record-name" hidden></bdi>
            </div>
          </div>
          <div class="view-tools">
            <button type="button" id="camera" title="Сменить камеру (C)" aria-label="Сменить камеру">${icon(videoIcon)} <span>СЗАДИ</span></button>
            <button type="button" id="restart" title="Перезапуск (R)" aria-label="Перезапуск">${icon(rotateIcon)}</button>
            <button type="button" id="sound" title="Звук" aria-label="Звук" aria-pressed="true">${icon(volumeIcon)}</button>
            <button type="button" id="menu-toggle" title="Меню паузы (Esc)" aria-label="Меню паузы (Esc)" aria-expanded="false" aria-controls="pause-menu" aria-haspopup="dialog">Esc</button>
            <button type="button" id="fullscreen" title="Полноэкранный режим" aria-label="Полноэкранный режим">${icon(expandIcon)}</button>
          </div>
        </div>
        <div class="spin-indicator" id="spin-indicator" aria-hidden="true" hidden></div>
        <aside class="race-results" id="race-results" aria-label="Результаты заезда" hidden>
          <h2>Финиш</h2>
          <ol id="finish-order" aria-live="polite"></ol>
        </aside>
        <div id="race-message" class="race-message" aria-live="polite" hidden></div>
        <div id="graphics-error" class="race-message" hidden>Для запуска 3D-трассы включите WebGL в браузере.</div>
        <div class="boost-hud" id="boost-hud" hidden>БУСТ <strong id="boost-level">100</strong></div>
        <div class="minimap movable-hud" id="minimap" role="group" tabindex="0" aria-label="Мини-карта. Перетащи мышью или перемещай стрелками" title="Перетащи мини-карту">
          <svg viewBox="0 0 116 104" role="img" aria-label="Положение автомобиля на трассе">
            <path id="map-outer" class="map-outer" d="${trackPath()}"/><path id="map-path" class="map-path" d="${trackPath()}"/>
            <circle id="map-start" cx="${trackMap(finish.x, finish.z)[0]}" cy="${trackMap(finish.x, finish.z)[1]}" r="2.2" fill="#f5eee8"/>
            <g id="peer-dots"></g>
            <circle id="map-dot" r="3.6"/>
          </svg>
          <span id="map-label">BLACKRIDGE</span>
        </div>
        <div class="speedometer movable-hud" id="speedometer" role="group" tabindex="0" aria-label="Приборы. Перетащи мышью или перемещай стрелками" title="Перетащи приборы">
          <div>
            <div class="rpm" id="rpm" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i class="${i > 19 ? 'redline' : ''}"></i>`).join('')}</div>
            <div class="speed-row"><div class="speed-value"><strong id="speed">000</strong> <span>КМ/Ч</span></div><div class="gear"><span id="gear-mode">АВТО</span><strong id="gear">N</strong></div></div>
          </div>
          <div class="driving-meters">
            <div class="steering-meter" id="steering-meter" role="meter" aria-label="Поворот передних колёс" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"></div>
            <div class="pedal-meters">
              <div class="pedal-meter brake-meter" id="brake-meter" role="meter" aria-label="Педаль тормоза" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="pedal-track" aria-hidden="true"><i></i></div><span class="pedal-value" aria-hidden="true">0%</span><span aria-hidden="true">Тормоз</span>
              </div>
              <div class="pedal-meter gas-meter" id="gas-meter" role="meter" aria-label="Педаль газа" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
                <div class="pedal-track" aria-hidden="true"><i></i></div><span class="pedal-value" aria-hidden="true">0%</span><span aria-hidden="true">Газ</span>
              </div>
            </div>
          </div>
        </div>
        <div class="touch-shift" id="touch-shift" hidden><button type="button" data-shift="-1" aria-label="Понизить передачу">−</button><button type="button" data-shift="1" aria-label="Повысить передачу">+</button></div>
        <div class="touch-controls" aria-label="Сенсорное управление">
          <div><button type="button" data-key="ArrowLeft" aria-label="Влево">${icon(leftIcon)}</button><button type="button" data-key="ArrowRight" aria-label="Вправо">${icon(rightIcon)}</button></div>
          <div><button type="button" data-key="ArrowDown">ТОРМОЗ</button><button type="button" data-key="ArrowUp">ГАЗ</button></div>
        </div>
        <dialog id="pause-menu" class="game-dialog pause-menu" aria-labelledby="pause-title">
          <header class="game-dialog-header">
            <h2 id="pause-title">Пауза</h2>
            <button type="button" class="primary" id="pause-resume" autofocus>Продолжить</button>
            <p class="pause-version" ${autoOnline ? '' : 'hidden'}>
              <a href="/version" target="_blank" rel="noopener">Версия сервера <code id="server-build"></code></a>
              <time id="deployment-time" hidden></time>
              <span id="old-client-build" hidden></span>
            </p>
          </header>
          <div class="pause-menu-body">
            <section class="pause-settings race-settings" id="pause-lobby" aria-labelledby="pause-lobby-title">
              <h3 id="pause-lobby-title">Настройки лобби</h3>
              <div>
                <div class="subheading"><h4>ТРАССА</h4></div>
                <div class="tire-options">${Object.entries(tracks).map(([id, track]) =>
                  `<button type="button" data-course="${id}" aria-pressed="${id === trackId}">${track.title}</button>`).join('')}</div>
              </div>
              <div>
                <div class="subheading"><h4>РЕЖИМ</h4></div>
                <div class="tire-options">${Object.entries(modes).map(([id, label]) =>
                  `<button type="button" data-rules="${id}" aria-pressed="${id === drivingMode}">${label}</button>`).join('')}</div>
              </div>
              <div class="room-settings" id="room-settings" hidden>
                <div class="room-buttons">
                  <button class="small-toggle" type="button" id="bot-open" aria-haspopup="dialog" aria-controls="bot-dialog">Управление ботами</button>
                </div>
              </div>
            </section>
            <section class="pause-settings race-settings" id="pause-car" aria-labelledby="pause-car-title">
              <h3 id="pause-car-title">Настройка болида</h3>
              <div>
                <div class="subheading"><h4>КОРОБКА ПЕРЕДАЧ</h4></div>
                <div class="tire-options" aria-label="Коробка передач">
                  <button type="button" data-mode="auto" aria-pressed="true">Автомат</button>
                  <button type="button" data-mode="manual" aria-pressed="false">Ручная</button>
                </div>
              </div>
              <div>
                <div class="subheading"><h4>ШИРИНА КОЛЕИ</h4></div>
                <div class="axle-controls">${[['front', 'Передняя'], ['rear', 'Задняя']].map(([axle, label]) => `
                  <div class="axle-row"><span>${label}</span><button type="button" data-track="${axle}" data-direction="-1" aria-label="${label} колея: сузить">−</button>
                  <output id="${axle}-track">—</output><button type="button" data-track="${axle}" data-direction="1" aria-label="${label} колея: расширить">+</button></div>`).join('')}
                </div>
              </div>
              <div>
                <div class="subheading"><h4>СТАБИЛИЗАЦИЯ РУЛЯ</h4></div>
                <button type="button" class="small-toggle" id="stability" aria-pressed="false" aria-label="Стабилизация">Выкл.</button>
              </div>
            </section>
            <section class="pause-settings race-settings" id="pause-game" aria-labelledby="pause-game-title">
              <h3 id="pause-game-title">Настройки игры</h3>
              <div class="nickname-setting">
                <label for="nickname">Ник игрока</label>
                <input id="nickname" type="text" maxlength="${nicknameLength * 2}" autocomplete="off" spellcheck="false" placeholder="Игрок">
              </div>
              <div>
                <div class="subheading"><h4>МИНИ-КАРТА</h4></div>
                <div class="minimap-controls">${minimapControls.map(({ key, label, min, max, initial }) => `
                  <div class="minimap-control">
                    <label for="${key}">${label}</label><output id="${key}-value" for="${key}">${initial}%</output>
                    <input id="${key}" type="range" min="${min}" max="${max}" step="5" value="${initial}">
                  </div>`).join('')}
                  <button type="button" class="small-toggle" id="minimap-reset">Вернуть мини-карту вправо</button>
                </div>
              </div>
              <div>
                <button type="button" class="small-toggle" id="speedometer-reset">Вернуть спидометр вниз</button>
              </div>
              <div>
                <div class="subheading"><h4>ЧУВСТВИТЕЛЬНОСТЬ КАМЕРЫ</h4></div>
                <div class="sensitivity">
                  <button type="button" data-look="-1" aria-label="Уменьшить чувствительность камеры">−</button>
                  <output id="look-speed">1,0×</output>
                  <button type="button" data-look="1" aria-label="Увеличить чувствительность камеры">+</button>
                </div>
              </div>
              <div class="binding-area">
                <div class="steering-settings">
                  <div class="subheading"><h4>РУЛЬ ГЕЙМПАДА</h4></div>
                  <div class="steering-options">${[['curve', 'Кривая руля', .05], ['deadZone', 'Мёртвая зона', .02]].map(([key, label, step]) =>
                    `<div class="axle-row"><span>${label}</span><button type="button" class="small-toggle" data-steering="${key}" data-step="${-step}" aria-label="${label}: уменьшить">−</button>
                      <output id="steering-${key}">—</output><button type="button" class="small-toggle" data-steering="${key}" data-step="${step}" aria-label="${label}: увеличить">+</button></div>`).join('')}</div>
                </div>
                <p class="stunt-hint" id="stunt-hint" hidden></p>
                <button class="small-toggle" type="button" id="bindings-open" aria-expanded="false">Настроить управление</button>
                <div id="bindings-panel" hidden>
                  <div class="binding-head"><span>ДЕЙСТВИЕ</span><span>КЛАВИАТУРА</span><span>ГЕЙМПАД</span></div>
                  <div id="binding-list"></div>
                  <button class="small-toggle" type="button" id="bindings-reset">Сбросить управление режима</button>
                </div>
              </div>
              <div class="binding-area">
                <button class="small-toggle" type="button" id="diag-toggle" aria-pressed="false">Сетевые логи · Выкл.</button>
                <div class="network-diag" id="diag-details" hidden aria-label="Сетевая диагностика">
                  <div class="subheading"><h4>ДИАГНОСТИКА</h4><span id="diagnostic-summary"></span></div>
                  <div class="room-buttons">
                    <button type="button" class="small-toggle" id="diag-mark" title="F8">Отметить рывок</button>
                    <button type="button" class="small-toggle" id="diag-export">Скачать сетевой лог</button>
                  </div>
                  <p id="diag-status" class="diagnostic-caption" role="status"></p>
                </div>
              </div>
            </section>
          </div>
        </dialog>
        <dialog id="bot-dialog" class="game-dialog bot-dialog" aria-labelledby="bot-title">
          <header class="game-dialog-header">
            <h2 id="bot-title">Управление ботами</h2>
            <button type="button" class="small-toggle" id="bot-close" autofocus>Закрыть</button>
          </header>
          <div class="bot-dialog-body">
            <section id="bot-setup" aria-label="Настройки нового бота">
              <h3 id="bot-car-label">Автомобиль</h3>
              <div class="bot-options bot-car-options" role="group" aria-labelledby="bot-car-label">${cars.map((car, i) => `
                <button type="button" class="small-toggle" data-bot-car="${i}" aria-pressed="${i === botCar}">${car.name}</button>`).join('')}
              </div>
              <h3 id="bot-level-label">Сложность</h3>
              <div class="bot-options bot-level-options" role="group" aria-labelledby="bot-level-label">${botLevels.map(level => `
                <button type="button" class="small-toggle" data-bot-level="${level}" aria-pressed="${level === botLevel}">${difficultyOptions[level]}</button>`).join('')}
              </div>
              <button type="button" class="primary" id="bot-add">Добавить бота</button>
            </section>
            <section aria-labelledby="bot-roster-title">
              <div class="bot-roster-heading"><h3 id="bot-roster-title">Боты в заезде</h3><span id="bot-count" role="status"></span></div>
              <p class="bot-note" id="bot-empty">Ботов пока нет.</p>
              <ul id="bot-list"></ul>
            </section>
          </div>
        </dialog>
      </div>
      <div class="telemetry">
        <div class="telemetry-label">${icon(gaugeIcon)} <span>ТЕЛЕМЕТРИЯ</span></div>
        <div class="reading"><span>ПРОДОЛЬНАЯ</span><strong><b id="accel">0.00</b> <small>G</small></strong></div>
        <div class="reading"><span>БОКОВАЯ</span><strong><b id="lateral">0.00</b> <small>G</small></strong></div>
        <div class="reading tires-live"><span>НАГРУЗКА КОЛЁС</span><div id="loads">${['ПЛ', 'ПП', 'ЗЛ', 'ЗП'].map(label => `<div><span>${label}</span><i><b></b></i></div>`).join('')}</div></div>
      </div>
      <section class="online-settings" aria-label="Сетевая игра">
        <div class="subheading"><h3>СЕТЕВАЯ ИГРА</h3><span id="net-status" role="status">${autoOnline ? 'Подключение…' : 'Одиночный режим'}</span></div>
        <form class="network-form" id="net-form" ${autoOnline ? 'hidden' : ''}>
          <input id="net-address" ${autoOnline ? 'hidden' : ''} type="text" inputmode="url" autocapitalize="off" spellcheck="false" aria-label="Адрес сервера" placeholder="Адрес сервера или текущий сайт">
          <button type="submit" id="net-action">Подключиться</button>
        </form>
      </section>
    </section>
    <aside class="garage" aria-label="Гараж">
      <div class="garage-title"><span>${icon(wheelIcon)}</span><div><h2>ГАРАЖ</h2><p>Машина и шины</p></div></div>
      <div class="garage-content">
        <div class="subheading"><h3>АВТОМОБИЛЬ</h3><span>${String(cars.length).padStart(2, '0')}</span></div>
        <div class="car-list" aria-label="Выбор автомобиля">${cars.map((car, i) => `
          <button type="button" class="car-option" data-car="${i}" aria-pressed="${i === 0}">
            <div class="car-thumb"><img alt="" draggable="false"></div>
            <div class="car-name"><strong>${car.name}</strong><span>${car.type}</span></div>
            <span class="option-state">${icon(checkIcon)}</span>
          </button>`).join('')}
        </div>
        <button type="button" class="small-toggle" id="car-settings-open" aria-haspopup="dialog" aria-controls="pause-menu">Настройка болида</button>
        <div class="car-specs">
          <div><span>МОЩНОСТЬ</span><strong id="power">340 <small>л.с.</small></strong></div>
          <div><span>МАССА</span><strong id="mass">1280 <small>кг</small></strong></div>
          <div><span>ПРИВОД</span><strong id="drive">RWD</strong></div>
        </div>
        <div class="tire-section">
          <div class="subheading"><h3>КОМПЛЕКТ ШИН</h3></div>
          <div class="tire-options" aria-label="Выбор шин">${compounds.map((tire, i) => `
            <button type="button" data-tire="${i}" aria-pressed="${i === 0}" title="${tire.detail}">${icon(circleIcon)} ${tire.name}</button>`).join('')}
          </div>
          <div class="tire-grip"><span>СЦЕПЛЕНИЕ <strong id="grip">1.04 μ</strong></span><div><i id="grip-bar"></i></div></div>
          <p class="tire-description" id="tire-detail">${compounds[0].detail}</p>
        </div>
        <div class="balance">
          <div class="subheading"><h3>РАЗВЕСОВКА</h3></div>
          <div class="balance-bar"><i id="balance-bar"></i></div>
          <div class="balance-labels"><span>ПЕРЕД <b id="balance-front">53%</b></span><span><b id="balance-rear">47%</b> ЗАД</span></div>
        </div>
      </div>
    </aside>
  </div>
  <footer class="controls">
    <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Управление</span></div>
    <div><kbd>ПРОБЕЛ</kbd><span>Ручник</span></div>
    <div><kbd>C</kbd><span>Камера</span></div>
    <div><kbd>R</kbd><span>Перезапуск</span></div>
    <div><kbd>Q</kbd><kbd>E</kbd><span>Передачи</span></div>
    <div><kbd>ESC</kbd><span>Пауза</span></div>
    <span class="track-label">${icon(mountainIcon)} <span id="footer-track">BLACKRIDGE</span></span>
  </footer>
  <div class="pad-info" id="pad-info" hidden>
    ${icon(gamepadIcon)} <b>ГЕЙМПАД</b><span>Левый стик — руль · Правый — обзор (нажать для сброса) · RT/LT — газ/тормоз · A — ручник · X — камера · Y — рестарт · LB/RB — передачи · B/Menu — пауза · View — гараж · Крестовина и A — меню</span>
  </div>
</main>`;

const get = (id) => document.getElementById(id);
const viewport = get('viewport');
const nicknameInput = get('nickname');
let nickname = normalizeNickname(playerSettings.nickname);
nicknameInput.value = nickname;
const spinIndicator = get('spin-indicator');
const spinDetector = new SpinDetector();
let spinIndicatorUntil = 0;
enableHudPositioning(viewport, get('speedometer'), get('speedometer-reset'), playerSettings.speedometerPosition,
  position => savePlayerSettings({ speedometerPosition: position }));
enableHudPositioning(viewport, get('minimap'), get('minimap-reset'), playerSettings.minimapPosition,
  position => savePlayerSettings({ minimapPosition: position }));
const startButton = get('start');
const menuToggle = get('menu-toggle');
const message = get('race-message');
const rpmBars = [...get('rpm').children];
const brakeMeter = get('brake-meter');
const gasMeter = get('gas-meter');
const steeringMeter = get('steering-meter');
const loadBars = [...get('loads').children];
const carButtons = [...document.querySelectorAll('[data-car]')];
const tireButtons = [...document.querySelectorAll('[data-tire]')];
const garage = document.querySelector('.garage');
const pauseMenu = get('pause-menu');
const botDialog = get('bot-dialog');
const dialogs = [botDialog, pauseMenu];
const keys = new Set();
const audio = new RaceAudio();
audio.enabled = playerSettings.sound !== false;
const gamepad = new GamepadInput();
const online = new OnlineSession(updateConnection, autoOnline, updateLobby, rememberBest);
const bindings = new Bindings();
const touchKeys = new Set();
let bindingEdit = null;
let garageNavigation = false;
const cameraLook = { yaw: 0, pitch: 0 };
let lookSpeed = 1;
let lookSettlesUntil = 0;
let wasOnline = false;
let hasJoinedOnline = false;
try {
  const savedLookSpeed = Number(localStorage.getItem('apex-look-speed'));
  if (savedLookSpeed >= .25 && savedLookSpeed <= 3) lookSpeed = savedLookSpeed;
} catch { /* Session-only setting */ }
const tuning = { stability: playerSettings.stability === true, front: 0, rear: 0 };
const trackWidthKey = 'apex-track-width';
const clampTrackWidth = offset => Math.max(-.15, Math.min(.15, offset));
try {
  const saved = JSON.parse(localStorage.getItem(trackWidthKey));
  for (const axle of ['front', 'rear']) {
    if (Number.isFinite(saved?.[axle])) tuning[axle] = clampTrackWidth(saved[axle]);
  }
} catch { /* Session-only setting */ }
let transmission = playerSettings.transmission === 'manual' ? 'manual' : 'auto';
let lastAudioGear = 1;
let carIndex = Math.max(0, cars.findIndex(car => car.name === playerSettings.car));
let tireIndex = Math.max(0, compounds.findIndex(tire => tire.name === playerSettings.tire));
let vehicle = new Vehicle(cars[carIndex], compounds[tireIndex], start, transmission, tuning);
let view;
let cockpit = playerSettings.cockpit === true;
let mode = 'ready';
let countdown = 0;
let raceDeadline = null;
let raceRevision;
let lap = 1;
let elapsed = 0;
let progress = 0;
let timing = false;
let previousSample = start.index;
let bestMs = 0;
const personalBests = {};
let pausedFrom = 'running';
let notice = 0;

try {
  view = createView(get('track'), get('driver-labels'));
} catch (error) {
  console.error(error);
  get('graphics-error').hidden = false;
  startButton.disabled = true;
  document.querySelector('.live-label').textContent = 'WEBGL НЕДОСТУПЕН';
}

try {
  if (view) {
    const thumbnails = carImages(document.createElement('canvas'), cars.map(car => new Vehicle(car, compounds[0], start)));
    carButtons.forEach((button, i) => { button.querySelector('img').src = thumbnails[i]; });
  }
} catch (error) {
  console.warn('Не удалось создать изображения машин', error);
}

const timeFormat = (seconds) => {
  const ms = Math.floor(Math.max(0, seconds) * 1000 + 1e-6);
  return `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};

const validLap = value => Number.isSafeInteger(value) && value > 0;

function rememberBest(track, elapsedMs) {
  if (!Object.hasOwn(tracks, track) || !validLap(elapsedMs)) return;
  const saved = readPlayerSettings().trackBests;
  const cached = validLap(saved?.[track]) ? saved[track] : Infinity;
  const lapMs = Math.min(elapsedMs, cached, personalBests[track] ?? Infinity);
  personalBests[track] = lapMs;
  if (track === trackId) bestMs = lapMs;
  if (lapMs < cached) savePlayerSettings({ trackBests: { ...saved, [track]: lapMs } });
}

function loadBest() {
  bestMs = 0;
  const saved = readPlayerSettings().trackBests?.[trackId];
  if (validLap(saved)) rememberBest(trackId, saved);
  if (personalBests[trackId]) bestMs = personalBests[trackId];
  let legacy = Infinity;
  try {
    for (const rules of Object.keys(modes)) {
      const prefix = trackId === 'blackridge' && rules === 'race' ? 'apex-best' : `apex-best-${trackId}-${rules}`;
      cars.forEach((_, car) => compounds.forEach((_, tire) => {
        const lapMs = Math.round(Number(localStorage.getItem(`${prefix}-${car}-${tire}`)) * 1000);
        if (validLap(lapMs)) legacy = Math.min(legacy, lapMs);
      }));
    }
  } catch { /* Session-only record */ }
  if (validLap(legacy)) rememberBest(trackId, legacy);
}

function updateStartButton() {
  const onlineRace = online.connected;
  const starting = mode === 'countdown' || (mode === 'paused' && pausedFrom === 'countdown');
  const action = onlineRace ? [playIcon, 'НАЧАТЬ ЗАЕЗД'] : {
    ready: [playIcon, 'НАЧАТЬ ЗАЕЗД'],
    countdown: [pauseIcon, 'ПАУЗА'],
    running: [pauseIcon, 'ПАУЗА'],
    paused: [playIcon, 'ПРОДОЛЖИТЬ'],
  }[mode];
  startButton.innerHTML = `${icon(action[0])} <span>${action[1]}</span> ${icon(arrowIcon)}`;
  startButton.disabled = !view || (onlineRace ? starting : autoOnline && !hasJoinedOnline);
  const restart = get('restart');
  restart.disabled = onlineRace && starting;
  const label = onlineRace ? 'Начать заезд' : 'Перезапуск';
  restart.innerHTML = icon(onlineRace ? playIcon : rotateIcon);
  restart.title = label;
  restart.setAttribute('aria-label', label);
}

function updateMode(next) {
  if (!view || (autoOnline && !online.connected && !hasJoinedOnline && next !== 'ready' && next !== 'paused')) return;
  mode = next;
  menuToggle.setAttribute('aria-expanded', mode === 'paused');
  updateStartButton();
  viewport.dataset.mode = mode;
  message.hidden = mode !== 'countdown';
  if (mode === 'countdown') {
    lastCount = -1;
    if (raceDeadline !== null) countdown = (raceDeadline - performance.now()) / 1000;
    refreshCountdown();
  }
}

function reset(next = online.connected || mode === 'paused' ? mode : 'ready') {
  bindingEdit = null;
  spinDetector.reset();
  spinIndicator.hidden = true;
  spinIndicatorUntil = 0;
  const spawn = online.connected ? gridSpawn(online.slot) : start;
  vehicle.reset(spawn);
  online.reset({ car: carIndex, tire: tireIndex, front: tuning.front, rear: tuning.rear });
  lastAudioGear = vehicle.gear;
  view?.snap();
  elapsed = 0;
  progress = sampleDelta(spawn.index, start.index);
  timing = false;
  previousSample = spawn.index;
  lap = 1;
  notice = 0;
  countdown = raceCountdownMs / 1000;
  if (next !== 'paused' || mode !== 'paused') updateMode(next);
}

function updateTrackLabels() {
  const track = tracks[trackId];
  get('track-title').innerHTML = trackId === 'blackridge' ? 'BLACKRIDGE<span> CIRCUIT</span>' : 'SPA<span>-FRANCORCHAMPS</span>';
  get('track-description').textContent = track.description;
  get('track-distance').textContent = lapDistance();
  get('map-label').textContent = track.mapName;
  get('footer-track').textContent = track.mapName;
  updateProjection();
  const path = trackPath();
  for (const id of ['map-outer', 'map-path']) get(id).setAttribute('d', path);
  const [x, y] = trackMap(finish.x, finish.z);
  get('map-start').setAttribute('cx', x);
  get('map-start').setAttribute('cy', y);
}

function updateSettings(track, rules, restart = true) {
  const changedTrack = selectTrack(track);
  const changedRules = selectMode(rules);
  if (changedTrack) {
    updateTrackLabels();
    view?.setTrack();
  }
  if (changedTrack || changedRules) {
    keys.clear();
    touchKeys.clear();
    get('boost-hud').hidden = drivingMode !== 'stunt';
    refreshBindings();
    loadBest();
    if (online.connected) {
      online.peers.clear();
      online.timeline.reset();
    }
    if (restart) reset();
  }
  document.querySelectorAll('[data-course], [data-rules]').forEach(button => {
    button.setAttribute('aria-pressed', (button.dataset.course ?? button.dataset.rules) ===
      (button.dataset.course ? trackId : drivingMode));
  });
}

function updateLobby(lobby) {
  get('room-settings').hidden = !lobby;
  if (!lobby) {
    if (botDialog.open) botDialog.close();
    updateSettings(trackId, drivingMode, false);
    updateTrackRecord();
    return;
  }
  updateSettings(lobby.track, lobby.mode, false);
  const revision = `${online.boot}:${lobby.rulesRevision}`;
  if (revision !== raceRevision) {
    raceRevision = revision;
    raceDeadline = online.raceDeadline();
    online.peers.clear();
    keys.clear();
    touchKeys.clear();
    if (raceDeadline === null && mode === 'paused') {
      pausedFrom = 'running';
      reset('paused');
    } else {
      if (botDialog.open) botDialog.close();
      if (pauseMenu.open) pauseMenu.close();
      const phase = raceDeadline !== null && raceDeadline > performance.now() ? 'countdown' : 'running';
      reset(phase);
    }
  }
  updateStartButton();
  updateTrackRecord(lobby.trackRecords?.[trackId]);
  updateFinishOrder(lobby.finishOrder);
  updateBotDialog(lobby);
}

function updateTrackRecord(record) {
  const name = get('track-record-name');
  get('track-record-time').textContent = record ? timeFormat(record.elapsedMs / 1000) : '—';
  name.hidden = !record;
  name.textContent = record?.name ?? '';
  name.title = record?.name ?? '';
}

function updateFinishOrder(entries) {
  get('race-results').hidden = entries.length === 0;
  const rows = entries.map(({ id, name, bot, elapsedMs }) => {
    const row = document.createElement('li');
    const driver = document.createElement('bdi');
    const time = document.createElement('time');
    const self = id === online.id;
    row.classList.toggle('self', self);
    driver.textContent = self ? 'Ты' : bot ? `Бот ${id}` : driverName(name, id);
    time.textContent = timeFormat(elapsedMs / 1000);
    row.append(driver, time);
    return row;
  });
  get('finish-order').replaceChildren(...rows);
}

function updateBotDialog(lobby) {
  const list = get('bot-list');
  const add = get('bot-add');
  const counter = get('bot-count');
  const focused = document.activeElement;
  const hadFocus = botDialog.contains(focused);
  const focusedBot = focused?.dataset.removeBot;
  const botLimit = Math.min(lobby.maxBots, online.limit - lobby.players.length);
  add.disabled = lobby.bots.length >= botLimit;
  get('bot-empty').hidden = lobby.bots.length > 0;
  const count = `${lobby.bots.length} / ${botLimit}`;
  if (counter.textContent !== count) counter.textContent = count;
  const rows = [];
  for (const bot of lobby.bots) {
    const row = document.createElement('li');
    const name = document.createElement('span');
    const detail = document.createElement('small');
    name.textContent = cars[bot.car]?.name ?? `Бот ${bot.id}`;
    detail.textContent = `Бот ${bot.id} · ${difficultyOptions[bot.difficulty]}`;
    name.append(detail);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'small-toggle';
    remove.textContent = 'Убрать';
    remove.dataset.removeBot = bot.id;
    remove.setAttribute('aria-label', `Убрать бота ${bot.id} (${cars[bot.car]?.name ?? 'машина не указана'})`);
    remove.addEventListener('click', () => online.send('lobby', { action: 'remove-bot', target: bot.id }));
    row.append(name, remove);
    rows.push(row);
  }
  list.replaceChildren(...rows);
  if (botDialog.open && hadFocus && (!botDialog.contains(document.activeElement) || focused.disabled)) {
    const nextRemove = focusedBot && (list.querySelector(`[data-remove-bot="${focusedBot}"]`) ?? list.querySelector('[data-remove-bot]'));
    const fallback = add.disabled ? get('bot-close') : add;
    (nextRemove || fallback).focus({ preventScroll: true });
  }
}

document.querySelectorAll('[data-course], [data-rules]').forEach(button => button.addEventListener('click', () => {
  const track = button.dataset.course;
  const rules = button.dataset.rules;
  if (online.connected) online.send('lobby', { action: track ? 'track' : 'mode', value: track ?? rules });
  else updateSettings(track ?? trackId, rules ?? drivingMode);
}));

get('bot-open').addEventListener('click', () => {
  if (bindingEdit) finishBinding(null);
  keys.clear();
  touchKeys.clear();
  botDialog.showModal();
});
get('bot-close').addEventListener('click', () => botDialog.close());
for (const button of botDialog.querySelectorAll('[data-bot-car], [data-bot-level]')) {
  button.addEventListener('click', () => {
    const { botCar: car, botLevel: level } = button.dataset;
    if (car !== undefined) botCar = Number(car);
    else botLevel = level;
    button.parentElement.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', false);
    button.setAttribute('aria-pressed', true);
  });
}
get('bot-add').addEventListener('click', () => online.send('lobby', {
  action: 'add-bot', car: botCar, difficulty: botLevel,
}));
menuToggle.addEventListener('click', togglePause);
get('pause-resume').addEventListener('click', () => pauseMenu.close());
get('car-settings-open').addEventListener('click', () => {
  togglePause();
  if (pauseMenu.open) get('pause-car').querySelector('button').focus();
});
pauseMenu.addEventListener('close', () => {
  if (bindingEdit) {
    bindingEdit = null;
    refreshBindings();
  }
  if (!pauseMenu.open && mode === 'paused') updateMode(pausedFrom);
});

function updateConnection(state, message) {
  const connecting = state === 'connecting';
  get('net-address').disabled = connecting || online.connected;
  get('net-action').textContent = autoOnline ? 'Повторить подключение' :
    connecting ? 'Отменить' : online.connected ? 'Выйти' : 'Подключиться';
  if (autoOnline) {
    get('net-form').hidden = state !== 'offline';
    if (!online.connected && !hasJoinedOnline) keys.clear();
  }
  get('net-status').textContent = connecting ? 'Подключение…' : online.connected ? 'На сервере' : message;
  if (connecting || (!online.connected && !wasOnline)) return;
  wasOnline = online.connected;
  if (online.connected) {
    hasJoinedOnline = true;
    online.send('nickname', { nickname });
  } else {
    updateLobby(null);
    get('peer-dots').replaceChildren();
    view?.snap();
    if (mode === 'ready') updateMode('ready');
  }
  updateStartButton();
  get('race-type').textContent = online.connected ? 'СЕТЕВОЙ ЗАЕЗД' : 'ЗАЕЗД НА ВРЕМЯ';
}

nicknameInput.addEventListener('change', () => {
  nickname = normalizeNickname(nicknameInput.value);
  nicknameInput.value = nickname;
  savePlayerSettings({ nickname });
  if (online.connected) online.send('nickname', { nickname });
  view?.snap();
});
nicknameInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') nicknameInput.blur();
});

get('net-form').addEventListener('submit', event => {
  event.preventDefault();
  if (online.socket) online.disconnect();
  else online.connect(autoOnline ? '' : get('net-address').value);
});

function chooseSetup(nextCar, nextTire, tuningChanged = false) {
  if (!tuningChanged && nextCar === carIndex && nextTire === tireIndex) return;
  carIndex = nextCar;
  tireIndex = nextTire;
  const spec = cars[carIndex];
  const compound = compounds[tireIndex];
  vehicle = new Vehicle(spec, compound, start, transmission, tuning);
  view?.setCar(vehicle);
  carButtons.forEach((button, index) => button.setAttribute('aria-pressed', index === carIndex));
  tireButtons.forEach((button, index) => button.setAttribute('aria-pressed', index === tireIndex));
  get('power').innerHTML = `${spec.power} <small>л.с.</small>`;
  get('mass').innerHTML = `${spec.mass} <small>кг</small>`;
  get('drive').textContent = spec.drive;
  get('front-track').textContent = `${vehicle.frontTrack.toFixed(2).replace('.', ',')} м`;
  get('rear-track').textContent = `${vehicle.rearTrack.toFixed(2).replace('.', ',')} м`;
  const front = Math.round(spec.loadFront * 100);
  get('balance-front').textContent = `${front}%`;
  get('balance-rear').textContent = `${100 - front}%`;
  get('balance-bar').style.width = `${front}%`;
  get('tire-detail').textContent = compound.detail;
  get('grip').textContent = `${compound.mu.toFixed(2)} μ`;
  get('grip-bar').style.width = `${compound.mu / 1.4 * 100}%`;
  loadBest();
  reset();
}

function togglePause() {
  if (pauseMenu.open) {
    pauseMenu.close();
  } else if (view) {
    if (mode !== 'paused') pausedFrom = mode;
    keys.clear();
    touchKeys.clear();
    updateMode('paused');
    pauseMenu.showModal();
    pauseMenu.scrollTop = 0;
  }
}

async function refreshVersion() {
  const buildLabel = get('server-build');
  try {
    const response = await fetch('/api/version', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Version request failed');
    const { build, deployedAt } = await response.json();
    buildLabel.textContent = build?.slice(0, 8) ?? '—';
    buildLabel.title = build ?? '';
    const time = get('deployment-time');
    time.hidden = !deployedAt;
    time.dateTime = deployedAt ?? '';
    if (deployedAt) time.textContent = new Date(deployedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    const notice = get('old-client-build');
    notice.hidden = !(clientBuild && build && clientBuild !== build);
    if (!notice.hidden) notice.textContent = `Вкладка ${clientBuild.slice(0, 8)} · обнови страницу`;
  } catch {
    buildLabel.textContent ||= '—';
  } finally {
    setTimeout(refreshVersion, 12000);
  }
}

function changeCamera() {
  cockpit = !cockpit;
  savePlayerSettings({ cockpit });
  showCameraSetting();
}

function showCameraSetting() {
  viewport.classList.toggle('cockpit', cockpit);
  get('camera').querySelector('span').textContent = cockpit ? 'ИЗНУТРИ' : 'СЗАДИ';
  view?.snap();
}

let lastCount = -1;
function refreshCountdown() {
  const count = Math.ceil(Math.max(0, Math.min(raceCountdownMs / 1000, countdown)));
  if (count === lastCount) return;
  lastCount = count;
  message.innerHTML = `<strong>${count}</strong><span>ПРИГОТОВЬТЕСЬ</span>`;
  audio.note(440);
}

function startRace() {
  if (online.connected) {
    if (!startButton.disabled) online.send('lobby', { action: 'start-race' });
  } else if (!startButton.disabled) {
    raceDeadline = null;
    raceRevision = undefined;
    reset('countdown');
  }
}

startButton.addEventListener('click', () => {
  if (online.connected || mode === 'ready') startRace();
  else togglePause();
});
get('restart').addEventListener('click', restartRace);

function restartRace() {
  if (online.connected) startRace();
  else if (mode === 'ready') reset('ready');
  else startRace();
}
function showSoundSetting() {
  get('sound').setAttribute('aria-pressed', audio.enabled);
  get('sound').innerHTML = icon(audio.enabled ? volumeIcon : muteIcon);
}

get('sound').addEventListener('click', () => {
  audio.setEnabled(!audio.enabled);
  savePlayerSettings({ sound: audio.enabled });
  showSoundSetting();
});
get('camera').addEventListener('click', changeCamera);
const fullscreenButton = get('fullscreen');
function updateFullscreenButton() {
  const expanded = document.fullscreenElement === viewport || viewport.classList.contains('expanded');
  const label = expanded ? 'Выйти из полноэкранного режима' : 'Войти в полноэкранный режим';
  fullscreenButton.title = label;
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.setAttribute('aria-pressed', expanded);
  fullscreenButton.innerHTML = icon(expanded ? collapseIcon : expandIcon);
}

async function exitFullscreen() {
  if (document.fullscreenElement === viewport) await document.exitFullscreen().catch(() => {});
  viewport.classList.remove('expanded');
  updateFullscreenButton();
}

async function toggleFullscreen() {
  if (document.fullscreenElement === viewport || viewport.classList.contains('expanded')) {
    await exitFullscreen();
    return;
  }
  try {
    await viewport.requestFullscreen();
  } catch {
    viewport.classList.add('expanded');
  }
  updateFullscreenButton();
}

fullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFullscreenButton);
updateFullscreenButton();
carButtons.forEach((button, i) => button.addEventListener('click', () => {
  chooseSetup(i, tireIndex);
  savePlayerSettings({ car: cars[i].name });
}));
tireButtons.forEach((button, i) => button.addEventListener('click', () => {
  chooseSetup(carIndex, i);
  savePlayerSettings({ tire: compounds[i].name });
}));

const transmissionButtons = [...get('pause-car').querySelectorAll('[data-mode]')];
transmissionButtons.forEach(button => button.addEventListener('click', () => {
  transmission = button.dataset.mode;
  vehicle.transmission = transmission;
  if (transmission === 'auto' && vehicle.selectedGear < 1) {
    vehicle.selectedGear = 1;
    vehicle.gear = 1;
  }
  savePlayerSettings({ transmission });
  showTransmissionSetting();
}));

function showTransmissionSetting() {
  transmissionButtons.forEach(option => option.setAttribute('aria-pressed', option.dataset.mode === transmission));
  get('gear-mode').textContent = transmission === 'auto' ? 'АВТО' : 'РУЧ.';
  get('touch-shift').hidden = transmission !== 'manual';
}

get('stability').addEventListener('click', () => {
  tuning.stability = !tuning.stability;
  vehicle.stability = tuning.stability;
  savePlayerSettings({ stability: tuning.stability });
  showStabilitySetting();
});

function showStabilitySetting() {
  get('stability').textContent = tuning.stability ? 'Вкл.' : 'Выкл.';
  get('stability').setAttribute('aria-pressed', tuning.stability);
}

document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => {
  const axle = button.dataset.track;
  const offset = clampTrackWidth(tuning[axle] + Number(button.dataset.direction) * .025);
  if (tuning[axle] === offset) return;
  tuning[axle] = offset;
  try {
    localStorage.setItem(trackWidthKey, JSON.stringify({ front: tuning.front, rear: tuning.rear }));
  } catch { /* Session-only setting */ }
  chooseSetup(carIndex, tireIndex, true);
}));

function shift(direction) {
  if (mode !== 'running') return;
  vehicle.shift(direction);
}

const showLookSpeed = () => {
  get('look-speed').textContent = `${lookSpeed.toLocaleString('ru', { minimumFractionDigits: 1 })}×`;
};
showLookSpeed();
document.querySelectorAll('[data-look]').forEach(button => button.addEventListener('click', () => {
  lookSpeed = Math.min(3, Math.max(.25, lookSpeed + Number(button.dataset.look) * .25));
  showLookSpeed();
  try { localStorage.setItem('apex-look-speed', String(lookSpeed)); } catch { /* Session-only setting */ }
}));

for (const { key, initial, min, max, property } of minimapControls) {
  const control = get(key);
  const saved = playerSettings[key];
  if (Number.isFinite(saved)) control.valueAsNumber = Math.min(max, Math.max(min, saved));
  else control.valueAsNumber = initial;
  function applyMinimapControl() {
    const value = control.valueAsNumber;
    const percentage = key === 'minimapTransparency' ? 100 - value : value;
    viewport.style.setProperty(property, percentage / 100);
    get(`${key}-value`).textContent = `${value}%`;
    control.setAttribute('aria-valuetext', `${value}%`);
  }
  control.addEventListener('input', applyMinimapControl);
  control.addEventListener('change', () => savePlayerSettings({ [key]: control.valueAsNumber }));
  applyMinimapControl();
}

document.querySelectorAll('[data-shift]').forEach(button => button.addEventListener('click', () => shift(Number(button.dataset.shift))));
window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('keydown', () => audio.unlock());

const drivingActions = ['gas', 'brake', 'left', 'right', 'slide', 'jump', 'boost', 'pitchUp', 'pitchDown',
  'rollLeft', 'rollRight', 'freeRoll', 'lookLeft', 'lookRight', 'lookUp', 'lookDown'];

function showSteeringSettings() {
  const { curve, deadZone } = bindings.steering;
  get('steering-curve').textContent = Math.round(curve * 100) + '%';
  get('steering-deadZone').textContent = Math.round(deadZone * 100) + '%';
}

document.querySelectorAll('[data-steering]').forEach(button => button.addEventListener('click', () => {
  bindings.adjustSteering(button.dataset.steering, Number(button.dataset.step));
  showSteeringSettings();
}));

function refreshBindings() {
  showSteeringSettings();
  const hint = get('stunt-hint');
  hint.hidden = drivingMode !== 'stunt';
  if (!hint.hidden) hint.textContent = ['jump', 'boost', 'slide', 'freeRoll'].map(action =>
    `${actions[action]} · ${bindings.label(action, 'key')} / ${bindings.label(action, 'pad')}`).join('  ·  ');
  get('binding-list').innerHTML = Object.keys(bindings.defaults).map(action => `
    <div class="binding-row"><span>${actions[action]}</span>
      ${['key', 'pad'].map(device => `<button type="button" class="small-toggle" data-bind="${action}" data-device="${device}"></button>`).join('')}
    </div>`).join('');
  for (const button of get('binding-list').querySelectorAll('[data-bind]')) {
    const { bind, device } = button.dataset;
    const listening = bindingEdit?.action === bind && bindingEdit.device === device;
    button.textContent = listening ? (device === 'key' ? 'Нажми клавишу' : 'Кнопка или ось') : bindings.label(bind, device);
    button.setAttribute('aria-label', actions[bind] + (device === 'key' ? ', клавиатура' : ', геймпад'));
    button.setAttribute('aria-pressed', listening);
  }
}

function finishBinding(value) {
  const edit = bindingEdit;
  bindingEdit = null;
  if (value) bindings.set(edit.action, edit.device, value);
  refreshBindings();
  get('binding-list').querySelector(`[data-bind="${edit.action}"][data-device="${edit.device}"]`)?.focus({ preventScroll: true });
}

get('binding-list').addEventListener('click', event => {
  const button = event.target.closest('[data-bind]');
  if (!button) return;
  const { bind, device } = button.dataset;
  bindingEdit = { action: bind, device };
  keys.clear();
  refreshBindings();
  get('binding-list').querySelector(`[data-bind="${bind}"][data-device="${device}"]`)?.focus({ preventScroll: true });
});
get('bindings-open').addEventListener('click', () => {
  const panel = get('bindings-panel');
  panel.hidden = !panel.hidden;
  get('bindings-open').setAttribute('aria-expanded', !panel.hidden);
  bindingEdit = null;
  refreshBindings();
});
get('bindings-reset').addEventListener('click', () => {
  bindingEdit = null;
  bindings.reset();
  refreshBindings();
});

function recenterCamera() {
  cameraLook.yaw = 0;
  cameraLook.pitch = 0;
  view?.snap();
}

window.addEventListener('keydown', event => {
  if (bindingEdit && (bindingEdit.device === 'key' || event.code === 'Escape')) {
    event.preventDefault();
    if (!event.repeat) finishBinding(event.code === 'Escape' ? null : event.code);
    return;
  }
  if (dialogs.some(dialog => dialog.open)) return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement) return;
  const { code } = event;
  if (code === 'F8') {
    event.preventDefault();
    if (!event.repeat) markNetworkHitch();
    return;
  }
  if (code === 'Space' && event.target instanceof HTMLButtonElement && mode !== 'running') return;
  if (drivingActions.some(action => bindings.uses(action, code))) {
    event.preventDefault();
    keys.add(code);
    if (!online.connected && mode === 'ready' && bindings.uses('gas', code)) startRace();
  }
  if (event.repeat) return;
  if (bindings.uses('down', code)) shift(-1);
  if (bindings.uses('up', code)) shift(1);
  if (bindings.uses('camera', code)) changeCamera();
  if (bindings.uses('fullscreen', code)) {
    event.preventDefault();
    toggleFullscreen();
  }
  if (bindings.uses('reset', code)) restartRace();
  if (bindings.uses('recenter', code)) recenterCamera();
  if (bindings.uses('pause', code) || code === 'Escape') {
    event.preventDefault();
    togglePause();
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  touchKeys.clear();
  if (!online.connected && (mode === 'running' || mode === 'countdown')) togglePause();
});
document.addEventListener('visibilitychange', () => {
  keys.clear();
  touchKeys.clear();
  online.setVisibility(!document.hidden);
  if (!document.hidden) view?.snap();
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touchKeys.add(button.dataset.key);
    if (!online.connected && mode === 'ready' && button.dataset.key === 'ArrowUp') startRace();
  });
  button.addEventListener('lostpointercapture', () => touchKeys.delete(button.dataset.key));
});

function controllerInput(now) {
  const pad = gamepad.poll(now, bindings.steering.deadZone);
  get('pad-info').hidden = !pad.connected;
  const modal = dialogs.find(dialog => dialog.open);
  const inGarage = garageNavigation && garage.contains(document.activeElement);
  app.classList.toggle('gamepad-navigation', pad.connected && (modal || inGarage || mode === 'ready'));
  if (!pad.connected) return pad;
  const pressed = pad.pressed;
  if (bindingEdit) {
    if (bindingEdit.device === 'pad' && pad.captured) finishBinding(pad.captured);
    return { ...pad, values: {} };
  }
  if (modal) {
    if (pressed('b') || pressed('start')) modal.close();
    else navigateMenu(modal, pad, modal.querySelector('[autofocus]'));
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('fullscreen', pad)) {
    toggleFullscreen();
    return { ...pad, values: {} };
  }
  if (pressed('back')) {
    garageNavigation = !inGarage;
    exitFullscreen().then(() => (garageNavigation ? carButtons[carIndex] : menuToggle).focus());
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('pause', pad) || (pressed('b') && !Object.keys(bindings.defaults).some(action => bindings.get(action, 'pad') === 'b'))) {
    audio.unlock();
    togglePause();
    return { ...pad, values: {} };
  }
  if (inGarage) {
    navigateMenu(garage, pad, carButtons[carIndex]);
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('recenter', pad)) recenterCamera();
  if (bindings.padPressed('camera', pad)) changeCamera();
  if (bindings.padPressed('reset', pad)) restartRace();
  if (mode === 'ready') {
    const viewportOnly = document.fullscreenElement || viewport.classList.contains('expanded');
    const menu = viewportOnly ? viewport : app;
    const fallback = viewportOnly ? get('restart') : startButton;
    if (navigateMenu(menu, pad, fallback)) return { ...pad, values: {} };
  } else {
    if (bindings.padPressed('down', pad)) shift(-1);
    if (bindings.padPressed('up', pad)) shift(1);
  }
  return pad;
}

function navigateMenu(menu, pad, fallback) {
  const activate = pad.pressed('a');
  if (!pad.move && !activate) return false;
  const focused = document.activeElement;
  if (pad.horizontalMove && menu.contains(focused) && focused.matches('input[type="range"]:not(:disabled)')) {
    const previous = focused.value;
    if (pad.horizontalMove > 0) focused.stepUp();
    else focused.stepDown();
    if (previous !== focused.value) {
      focused.dispatchEvent(new Event('input', { bubbles: true }));
      focused.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return false;
  }
  const options = [...menu.querySelectorAll('button:not(:disabled):not([data-key]):not([data-shift]), input:is([type="range"], #nickname):not(:disabled)')]
    .filter(button => button.getClientRects().length);
  const current = options.indexOf(focused);
  if (pad.move && options.length) {
    const next = current < 0 ? 0 : (current + pad.move + options.length) % options.length;
    options[next].focus();
  }
  if (activate) {
    audio.unlock();
    const chosen = options.includes(document.activeElement) ? document.activeElement : fallback;
    if (chosen instanceof HTMLButtonElement) chosen.click();
  }
  return activate;
}

function readInputs(pad) {
  if (dialogs.some(dialog => dialog.open)) return neutralInput;
  const key = action => bindings.keyActive(action, keys);
  const padValue = action => bindings.padValue(action, pad);
  const value = action => Math.max(Number(key(action)), padValue(action));
  const digital = Number(key('right') || touchKeys.has('ArrowRight')) - Number(key('left') || touchKeys.has('ArrowLeft'));
  return {
    throttle: Math.max(value('gas'), Number(touchKeys.has('ArrowUp'))),
    reverse: Math.max(value('brake'), Number(touchKeys.has('ArrowDown'))),
    steer: digital || steeringCurve(padValue('right') - padValue('left'), bindings.steering.curve),
    handbrake: value('slide') > .45,
    jump: value('jump') > .45, boost: value('boost') > .45,
    pitch: value('pitchDown') - value('pitchUp'), roll: value('rollRight') - value('rollLeft'),
    freeRoll: value('freeRoll') > .45,
    lookX: value('lookRight') - value('lookLeft'), lookY: value('lookDown') - value('lookUp'),
  };
}

function updateLap(dt) {
  if (vehicle.gear !== lastAudioGear) {
    audio.note(vehicle.gear > lastAudioGear ? 290 : 185, .075);
    lastAudioGear = vehicle.gear;
  }
  if (timing) elapsed += dt;
  const { point } = nearest(vehicle.x, vehicle.z);
  const lapSamples = samples.length;
  const delta = sampleDelta(point.index, previousSample);
  if (Math.abs(delta) < 10) {
    progress += delta;
  }
  previousSample = point.index;
  if (!timing && progress >= finishOffset) {
    timing = true;
    progress -= finishOffset;
  } else if (timing && progress >= lapSamples) {
    if (!online.connected) rememberBest(trackId, Math.round(elapsed * 1000));
    elapsed = 0;
    progress -= lapSamples;
    lap++;
  }
}

function updatePeerMap() {
  if (!online.connected) return;
  const others = [...online.peers.values()];
  const people = others.filter(peer => !peer.bot).length + 1;
  const botCount = others.length + 1 - people;
  get('net-status').textContent = `Игроки: ${people} / ${online.limit}${botCount ? ' · Ботов: ' + botCount : ''}`;
  const group = get('peer-dots');
  for (const dot of [...group.children]) {
    if (!online.peers.has(Number(dot.dataset.peer))) dot.remove();
  }
  for (const [id, peer] of online.peers) {
    let dot = group.querySelector(`[data-peer="${id}"]`);
    if (!dot) {
      dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.dataset.peer = id;
      if (peer.bot) dot.classList.add('bot-dot');
      dot.setAttribute('r', 3);
      group.append(dot);
    }
    const [x, y] = trackMap(peer.vehicle.x, peer.vehicle.z);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
  }
}

function updateMeter(meter, value) {
  const percent = String(Math.round(value * 100));
  if (meter.getAttribute('aria-valuenow') === percent) return;
  meter.setAttribute('aria-valuenow', percent);
  meter.style.setProperty('--meter-level', `${percent}%`);
  const label = meter.querySelector('.pedal-value');
  if (label) label.textContent = `${percent}%`;
}

function updateHud(input = neutralInput) {
  const diagnostic = online.diagnostics?.latest;
  if (diagnostic) get('diagnostic-summary').textContent =
    `RTT ${diagnostic.rttMs ?? '—'} мс · С последнего снимка: ${diagnostic.snapshotAgeMs === null ? '—' : Math.round(diagnostic.snapshotAgeMs) + ' мс'}`;
  get('boost-level').textContent = Math.round(vehicle.boost);
  get('speed').textContent = String(Math.round(vehicle.speed * 3.6)).padStart(3, '0');
  get('gear').textContent = vehicle.gear < 0 ? 'R' : vehicle.gear === 0 || (transmission === 'auto' && vehicle.speed < .35) ? 'N' : vehicle.gear;
  get('time').textContent = timeFormat(elapsed);
  get('best').textContent = bestMs ? timeFormat(bestMs / 1000) : '—';
  get('lap').textContent = String(lap).padStart(2, '0');
  get('accel').textContent = (vehicle.ax / 9.81).toFixed(2);
  get('lateral').textContent = (Math.abs(vehicle.ay) / 9.81).toFixed(2);
  rpmBars.forEach((bar, i) => bar.classList.toggle('lit', i < vehicle.rpm / 7900 * rpmBars.length));
  updateMeter(brakeMeter, input.reverse);
  updateMeter(gasMeter, input.throttle);
  const steer = (vehicle.wheels[0].angle + vehicle.wheels[1].angle) / (2 * (vehicle.spec.steerLock ?? maxSteerAngle));
  updateMeter(steeringMeter, Math.max(-1, Math.min(1, steer)));
  vehicle.wheels.forEach((wheel, i) => {
    loadBars[i].querySelector('b').style.width = `${Math.min(100, wheel.load / (vehicle.spec.mass * 9.81 * .45) * 100)}%`;
    loadBars[i].title = `${Math.round(wheel.load)} Н · ${Math.round(wheel.grip * 100)}% сцепления`;
  });
  const [x, y] = trackMap(vehicle.x, vehicle.z);
  get('map-dot').setAttribute('cx', x);
  get('map-dot').setAttribute('cy', y);
  updatePeerMap();
}

function markNetworkHitch() {
  const diagnostics = online.diagnostics;
  if (!diagnostics) return;
  const latest = diagnostics.snapshot;
  diagnostics.event('player-mark', {
    sequence: latest?.sequence, serverMs: latest?.time, speedKmh: Math.round(vehicle.speed * 3.6),
  });
  get('diag-status').textContent = 'Момент отмечен. Скачай лог после заезда.';
}

get('diag-toggle').addEventListener('click', () => {
  const enabled = !online.diagnostics;
  applyDiagnosticsSetting(enabled);
  savePlayerSettings({ diagnostics: enabled });
});

function applyDiagnosticsSetting(enabled) {
  online.setDiagnostics(enabled);
  get('diag-toggle').setAttribute('aria-pressed', enabled);
  get('diag-toggle').textContent = `Сетевые логи · ${enabled ? 'Вкл.' : 'Выкл.'}`;
  get('diag-details').hidden = !enabled;
  get('diagnostic-summary').textContent = '';
  get('diag-status').textContent = '';
}
get('diag-mark').addEventListener('click', markNetworkHitch);
get('diag-export').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  const status = get('diag-status');
  status.textContent = 'Собираю данные клиента и сервера…';
  try {
    const result = await online.exportDiagnostics();
    if (!result) return;
    const { report, included } = result;
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'apex-network-' + new Date().toISOString().replaceAll(':', '-') + '.json';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = included ? 'Лог клиента и сервера скачан.' : 'Лог скачан с данными, которые успел получить браузер.';
  } finally {
    button.disabled = false;
  }
});

let previousTime = performance.now();
let accumulator = 0;
let hudWait = 0;
function frame(now) {
  const frameMs = Math.max(0, now - previousTime);
  const dt = Math.min(.09, frameMs / 1000);
  previousTime = now;
  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }
  const pad = controllerInput(now);
  const input = readInputs(pad);
  const looking = Boolean(input.lookX || input.lookY);
  if (looking) {
    lookSettlesUntil = now + 360;
    cameraLook.yaw = (cameraLook.yaw + input.lookX * 2.35 * lookSpeed * dt) % (2 * Math.PI);
    cameraLook.pitch = Math.max(-.52, Math.min(.52, cameraLook.pitch - input.lookY * 1.7 * lookSpeed * dt));
  }
  if (mode === 'countdown' || (mode === 'paused' && pausedFrom === 'countdown' && raceDeadline !== null)) {
    raceDeadline = online.raceDeadline() ?? raceDeadline;
    countdown = raceDeadline === null ? countdown - dt : (raceDeadline - now) / 1000;
    if (countdown <= 0) {
      if (mode === 'paused') {
        pausedFrom = 'running';
        updateStartButton();
      } else {
        updateMode('running');
        message.innerHTML = '<strong>СТАРТ</strong>';
        message.hidden = false;
        notice = .65;
        audio.note(880, .22);
      }
    } else if (mode === 'countdown') refreshCountdown();
  }
  const running = mode === 'running';
  if (running || (online.connected && mode === 'paused' && pausedFrom === 'running')) {
    accumulator += dt;
    while (accumulator >= stepTime) {
      vehicle.step(running ? input : neutralInput, course);
      if (running) {
        updateLap(stepTime);
        if (spinDetector.step(vehicle, stepTime)) {
          spinIndicator.hidden = false;
          spinIndicatorUntil = now + 1600;
        }
      }
      accumulator -= stepTime;
    }
  } else {
    accumulator = 0;
  }
  if (online.connected) {
    online.interpolate(now);
    online.publish(vehicle, now);
  }
  if (running && notice > 0 && (notice -= dt) <= 0) message.hidden = true;
  if (spinIndicatorUntil && now >= spinIndicatorUntil) {
    spinIndicator.hidden = true;
    spinIndicatorUntil = 0;
  }
  if (online.diagnostics) {
    online.sampleDiagnostics(now, frameMs, { track: trackId, mode: drivingMode, car: carIndex,
      speedKmh: Math.round(vehicle.speed * 3.6), revision: online.revision });
  }
  audio.update(vehicle, running);
  view?.draw(vehicle, cockpit, running && vehicle.braking, dt,
    running || online.connected || now < lookSettlesUntil,
    online.peers, cameraLook, nickname || (online.connected ? driverName('', online.id) : ''), online.lobby?.names);
  if ((hudWait -= dt) <= 0) {
    hudWait = .06;
    updateHud(running ? input : neutralInput);
  }
  requestAnimationFrame(frame);
}
chooseSetup(carIndex, tireIndex, true);
showCameraSetting();
showSoundSetting();
showTransmissionSetting();
showStabilitySetting();
if (playerSettings.diagnostics === true) applyDiagnosticsSetting(true);
refreshBindings();
updateHud();
if (autoOnline && view) online.connect('');
if (autoOnline) refreshVersion();
requestAnimationFrame(frame);
