import '@fontsource-variable/roboto-condensed';
import '@fontsource-variable/roboto-mono';
import './style.css';
import flagIcon from 'lucide/icons/flag.svg?raw';
import checkIcon from 'lucide/icons/check.svg?raw';
import targetIcon from 'lucide/icons/target.svg?raw';
import videoIcon from 'lucide/icons/video.svg?raw';
import expandIcon from 'lucide/icons/maximize.svg?raw';
import rotateIcon from 'lucide/icons/rotate-ccw.svg?raw';
import pauseIcon from 'lucide/icons/pause.svg?raw';
import playIcon from 'lucide/icons/play.svg?raw';
import settingsIcon from 'lucide/icons/settings.svg?raw';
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
import { cars, compounds, stepTime, Vehicle } from './physics.js';
import { course, finish, finishOffset, lapLength, nearest, samples, selectTrack, start, trackBounds, trackId, tracks } from './course.js';
import { carImages, createView } from './scene.js';
import { difficultyOptions, Rival, sampleDelta } from './rival.js';
import { RaceAudio } from './audio.js';
import { GamepadInput } from './gamepad.js';
import { actions, Bindings, steeringCurve } from './bindings.js';
import { drivingMode, modes, selectMode } from './arcade.js';
import { OnlineSession } from './online.js';
import { gridSpawn, neutralInput } from './network-state.js';

const app = document.querySelector('#app');
const autoOnline = document.querySelector('meta[name="apex-online"]')?.content === 'same-origin';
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
        <div class="hud-top">
          <div class="lap-clock">
            <div><span class="eyebrow">КРУГ <b id="lap">01</b></span><strong id="time">00:00.000</strong></div>
            <div id="race-position" hidden><span class="eyebrow">ПОЗИЦИЯ</span><strong id="position">1 / 2</strong></div>
            <div class="best"><span class="eyebrow">ЛУЧШИЙ</span><strong id="best">—</strong></div>
          </div>
          <div class="view-tools">
            <button type="button" id="camera" title="Сменить камеру (C)" aria-label="Сменить камеру">${icon(videoIcon)} <span>СЗАДИ</span></button>
            <button type="button" id="restart" title="Перезапуск (R)" aria-label="Перезапуск">${icon(rotateIcon)}</button>
            <button type="button" id="sound" title="Звук" aria-label="Звук" aria-pressed="true">${icon(volumeIcon)}</button>
            <button type="button" id="settings-open" title="Настройки заезда" aria-label="Настройки заезда" aria-haspopup="dialog" aria-controls="settings-dialog">${icon(settingsIcon)}</button>
            <button type="button" id="fullscreen" title="Полноэкранный режим" aria-label="Полноэкранный режим">${icon(expandIcon)}</button>
          </div>
        </div>
        <div id="race-message" class="race-message" aria-live="polite" hidden></div>
        <div id="graphics-error" class="race-message" hidden>Для запуска 3D-трассы включите WebGL в браузере.</div>
        <div class="hud-bottom">
          <div class="speedometer">
            <div class="rpm" id="rpm" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i class="${i > 19 ? 'redline' : ''}"></i>`).join('')}</div>
            <div class="speed-row"><div class="speed-value"><strong id="speed">000</strong> <span>КМ/Ч</span></div><div class="gear"><span id="gear-mode">АВТО</span><strong id="gear">N</strong></div></div>
          </div>
          <div class="boost-hud" id="boost-hud" hidden>БУСТ <strong id="boost-level">100</strong></div>
          <div class="minimap" aria-label="Карта трассы">
            <svg viewBox="0 0 116 104" role="img" aria-label="Положение автомобиля на трассе">
              <path id="map-outer" class="map-outer" d="${trackPath()}"/><path id="map-path" class="map-path" d="${trackPath()}"/>
              <circle id="map-start" cx="${trackMap(finish.x, finish.z)[0]}" cy="${trackMap(finish.x, finish.z)[1]}" r="2.2" fill="#f5eee8"/>
              <g id="peer-dots"></g>
              <circle id="rival-dot" r="3.6" hidden/>
              <circle id="map-dot" r="3.6"/>
            </svg>
            <span id="map-label">BLACKRIDGE</span>
          </div>
        </div>
        <div class="touch-shift" id="touch-shift" hidden><button type="button" data-shift="-1" aria-label="Понизить передачу">−</button><button type="button" data-shift="1" aria-label="Повысить передачу">+</button></div>
        <div class="touch-controls" aria-label="Сенсорное управление">
          <div><button type="button" data-key="ArrowLeft" aria-label="Влево">${icon(leftIcon)}</button><button type="button" data-key="ArrowRight" aria-label="Вправо">${icon(rightIcon)}</button></div>
          <div><button type="button" data-key="ArrowDown">ТОРМОЗ</button><button type="button" data-key="ArrowUp">ГАЗ</button></div>
        </div>
        <dialog id="settings-dialog" class="game-dialog" aria-labelledby="settings-title">
          <header class="game-dialog-header">
            <h2 id="settings-title">Настройки заезда</h2>
            <button type="button" class="small-toggle" id="settings-close" autofocus>Закрыть</button>
          </header>
          <section class="race-settings" id="race-config">
            <div>
              <div class="subheading"><h3>ТРАССА</h3></div>
              <div class="tire-options">${Object.entries(tracks).map(([id, track]) =>
                `<button type="button" data-course="${id}" aria-pressed="${id === trackId}">${track.title}</button>`).join('')}</div>
            </div>
            <div>
              <div class="subheading"><h3>РЕЖИМ</h3></div>
              <div class="tire-options">${Object.entries(modes).map(([id, label]) =>
                `<button type="button" data-rules="${id}" aria-pressed="${id === drivingMode}">${label}</button>`).join('')}</div>
            </div>
            <div>
              <div class="subheading"><h3>КОРОБКА ПЕРЕДАЧ</h3></div>
              <div class="tire-options" aria-label="Коробка передач">
                <button type="button" data-mode="auto" aria-pressed="true">Автомат</button>
                <button type="button" data-mode="manual" aria-pressed="false">Ручная</button>
              </div>
            </div>
            <div>
              <div class="subheading"><h3>СОПЕРНИК В ОДИНОЧНОМ ЗАЕЗДЕ</h3></div>
              <div class="difficulty-options" aria-label="Сложность соперника">${Object.entries(difficultyOptions).map(([value, label]) =>
                `<button type="button" data-difficulty="${value}" aria-pressed="${value === 'off'}">${label}</button>`).join('')}</div>
            </div>
            <div>
              <div class="subheading"><h3>ШИРИНА КОЛЕИ</h3></div>
              <div class="axle-controls">${[['front', 'Передняя'], ['rear', 'Задняя']].map(([axle, label]) => `
                <div class="axle-row"><span>${label}</span><button type="button" data-track="${axle}" data-direction="-1" aria-label="${label} колея: сузить">−</button>
                <output id="${axle}-track">—</output><button type="button" data-track="${axle}" data-direction="1" aria-label="${label} колея: расширить">+</button></div>`).join('')}
              </div>
            </div>
            <div>
              <div class="subheading"><h3>СТАБИЛИЗАЦИЯ РУЛЯ</h3></div>
              <button type="button" class="small-toggle" id="stability" aria-pressed="true" aria-label="Стабилизация">Вкл.</button>
              <div class="subheading look-setting"><h3>ЧУВСТВИТЕЛЬНОСТЬ КАМЕРЫ</h3></div>
              <div class="sensitivity">
                <button type="button" data-look="-1" aria-label="Уменьшить чувствительность камеры">−</button>
                <output id="look-speed">1,0×</output>
                <button type="button" data-look="1" aria-label="Увеличить чувствительность камеры">+</button>
              </div>
            </div>
            <div class="binding-area">
              <div class="steering-settings">
                <div class="subheading"><h3>РУЛЬ ГЕЙМПАДА</h3></div>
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
          </section>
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
        <div class="network-diag" aria-label="Сетевая диагностика">
          <div class="subheading"><h3>ДИАГНОСТИКА</h3><span id="diagnostic-summary"></span></div>
          <div class="room-buttons">
            <button type="button" class="small-toggle" id="diag-mark" title="F8">Отметить рывок</button>
            <button type="button" class="small-toggle" id="diag-export">Скачать сетевой лог</button>
          </div>
          <p id="diag-status" class="diagnostic-caption" role="status"></p>
        </div>
        <div class="room-settings" id="room-settings" hidden>
          <div class="subheading"><h3>ЛОББИ</h3><span id="room-leader"></span></div>
          <div class="room-buttons">
            <button class="small-toggle" type="button" id="bot-open" aria-haspopup="dialog" aria-controls="bot-dialog">Управление ботами</button>
          </div>
          <div class="room-buttons" id="room-players"></div>
        </div>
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
</main>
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
      <p class="bot-note" id="bot-permissions" hidden>Состав меняет ведущий лобби.</p>
      <p class="bot-note" id="bot-empty">Ботов пока нет.</p>
      <ul id="bot-list"></ul>
    </section>
  </div>
</dialog>`;

const get = (id) => document.getElementById(id);
const viewport = get('viewport');
const startButton = get('start');
const message = get('race-message');
const rpmBars = [...get('rpm').children];
const loadBars = [...get('loads').children];
const carButtons = [...document.querySelectorAll('[data-car]')];
const tireButtons = [...document.querySelectorAll('[data-tire]')];
const settingsDialog = get('settings-dialog');
const botDialog = get('bot-dialog');
const keys = new Set();
const audio = new RaceAudio();
const gamepad = new GamepadInput();
const online = new OnlineSession(updateConnection, autoOnline, updateLobby);
const bindings = new Bindings();
const touchKeys = new Set();
let bindingEdit = null;
const cameraLook = { yaw: 0, pitch: 0 };
let lookSpeed = 1;
let lookSettlesUntil = 0;
let wasOnline = false;
let hasJoinedOnline = false;
try {
  const savedLookSpeed = Number(localStorage.getItem('apex-look-speed'));
  if (savedLookSpeed >= .25 && savedLookSpeed <= 3) lookSpeed = savedLookSpeed;
} catch { /* Session-only setting */ }
const tuning = { stability: true, front: 0, rear: 0 };
let transmission = 'auto';
let difficulty = 'off';
let rival = null;
let gridProgress = 0;
let lastAudioGear = 1;
let carIndex = 0;
let tireIndex = 0;
let vehicle = new Vehicle(cars[0], compounds[0], start);
let view;
let cockpit = false;
let mode = 'ready';
let countdown = 0;
let lap = 1;
let elapsed = 0;
let progress = 0;
let timing = false;
let previousSample = start.index;
let best = 0;
let pausedFrom = 'running';
let notice = 0;

try {
  view = createView(get('track'));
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

function bestKey() {
  return trackId === 'blackridge' && drivingMode === 'race'
    ? `apex-best-${carIndex}-${tireIndex}` : `apex-best-${trackId}-${drivingMode}-${carIndex}-${tireIndex}`;
}

function loadBest() {
  try {
    best = Number(localStorage.getItem(bestKey())) || 0;
  } catch {
    best = 0;
  }
}

function updateMode(next) {
  if (!view || (autoOnline && !online.connected && !hasJoinedOnline && next !== 'ready')) return;
  mode = next;
  const action = {
    ready: [playIcon, 'НАЧАТЬ ЗАЕЗД'],
    countdown: [pauseIcon, 'ПАУЗА'],
    running: [pauseIcon, 'ПАУЗА'],
    paused: [playIcon, 'ПРОДОЛЖИТЬ'],
  }[mode];
  startButton.innerHTML = `${icon(action[0])} <span>${action[1]}</span> ${icon(arrowIcon)}`;
  viewport.dataset.mode = mode;
  message.hidden = mode === 'ready' || mode === 'running';
  if (mode === 'paused') {
    message.innerHTML = `<strong>ПАУЗА</strong><div class="pause-actions">
      <button type="button" data-pause="resume">Продолжить</button>
      <button type="button" data-pause="settings" aria-haspopup="dialog" aria-controls="settings-dialog">Настройки</button>
    </div>`;
  }
  if (mode === 'countdown') {
    lastCount = -1;
    refreshCountdown();
  }
}

function reset(next = 'ready') {
  bindingEdit = null;
  const spawn = online.connected ? gridSpawn(online.slot) : start;
  vehicle.reset(spawn);
  online.reset({ car: carIndex, tire: tireIndex, front: tuning.front, rear: tuning.rear });
  rival?.reset();
  gridProgress = 0;
  lastAudioGear = vehicle.gear;
  view?.snap();
  elapsed = 0;
  progress = sampleDelta(spawn.index, start.index);
  timing = false;
  previousSample = spawn.index;
  lap = 1;
  notice = 0;
  countdown = 2.8;
  const nextMode = online.connected && autoOnline ? 'running' : next;
  if (settingsDialog.open && mode === 'paused') pausedFrom = nextMode === 'ready' ? 'countdown' : nextMode;
  else updateMode(nextMode);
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
  const canEdit = !online.connected || online.lobby?.leader === online.id;
  document.querySelectorAll('[data-course], [data-rules]').forEach(button => {
    button.disabled = !canEdit;
    button.setAttribute('aria-pressed', (button.dataset.course ?? button.dataset.rules) ===
      (button.dataset.course ? trackId : drivingMode));
  });
}

function updateLobby(lobby) {
  get('room-settings').hidden = !lobby;
  if (!lobby) {
    if (botDialog.open) botDialog.close();
    updateSettings(trackId, drivingMode, false);
    return;
  }
  updateSettings(lobby.track, lobby.mode);
  const canEdit = lobby.leader === online.id;
  get('room-leader').textContent = canEdit ? 'Ты ведущий' : `Ведущий · игрок ${lobby.leader}`;
  updateBotDialog(lobby, canEdit);
  const players = get('room-players');
  players.replaceChildren();
  if (canEdit) for (const id of lobby.players) {
    if (id !== online.id) players.append(roomButton(`Передать лидерство игроку ${id}`, 'leader', id));
  }
}

function updateBotDialog(lobby, canEdit) {
  const list = get('bot-list');
  const setup = get('bot-setup');
  const add = get('bot-add');
  const counter = get('bot-count');
  const focused = document.activeElement;
  const hadFocus = botDialog.contains(focused);
  const focusedBot = focused?.dataset.removeBot;
  const botLimit = Math.min(lobby.maxBots, online.limit - lobby.players.length);
  setup.hidden = !canEdit;
  get('bot-permissions').hidden = canEdit;
  add.disabled = !canEdit || lobby.bots.length >= botLimit;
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
    row.append(name);
    if (canEdit) {
      const remove = roomButton('Убрать', 'remove-bot', bot.id);
      remove.dataset.removeBot = bot.id;
      remove.setAttribute('aria-label', `Убрать бота ${bot.id} (${cars[bot.car]?.name ?? 'машина не указана'})`);
      row.append(remove);
    }
    rows.push(row);
  }
  list.replaceChildren(...rows);
  if (botDialog.open && hadFocus &&
      (!botDialog.contains(document.activeElement) || focused.disabled || (!canEdit && setup.contains(focused)))) {
    const nextRemove = focusedBot && (list.querySelector(`[data-remove-bot="${focusedBot}"]`) ?? list.querySelector('[data-remove-bot]'));
    const fallback = canEdit && !add.disabled ? add : get('bot-close');
    (nextRemove || fallback).focus({ preventScroll: true });
  }
}

function roomButton(label, action, target) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'small-toggle';
  button.textContent = label;
  button.addEventListener('click', () => online.send('lobby', { action, target }));
  return button;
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
function openSettings(trigger) {
  if (mode === 'running' || mode === 'countdown') togglePause();
  keys.clear();
  touchKeys.clear();
  trigger.focus({ preventScroll: true });
  settingsDialog.showModal();
}

message.addEventListener('click', event => {
  const button = event.target.closest('[data-pause]');
  if (button?.dataset.pause === 'resume') togglePause();
  if (button?.dataset.pause === 'settings') openSettings(button);
});
get('settings-open').addEventListener('click', event => openSettings(event.currentTarget));
get('settings-close').addEventListener('click', () => settingsDialog.close());
settingsDialog.addEventListener('close', () => {
  if (bindingEdit) {
    bindingEdit = null;
    refreshBindings();
  }
});

function updateConnection(state, message) {
  const connecting = state === 'connecting';
  get('net-address').disabled = connecting || online.connected;
  get('net-action').textContent = autoOnline ? 'Повторить подключение' :
    connecting ? 'Отменить' : online.connected ? 'Выйти' : 'Подключиться';
  if (autoOnline) {
    get('net-form').hidden = state !== 'offline';
    startButton.disabled = !view || (!online.connected && !hasJoinedOnline);
    if (!online.connected && !hasJoinedOnline) keys.clear();
  }
  get('net-status').textContent = connecting ? 'Подключение…' : online.connected ? 'На сервере' : message;
  if (connecting || (!online.connected && !wasOnline)) return;
  wasOnline = online.connected;
  if (online.connected) {
    const { track, mode: rules } = online.lobby;
    const needsSpawn = !hasJoinedOnline || track !== trackId || rules !== drivingMode;
    hasJoinedOnline = true;
    updateSettings(track, rules, false);
    if (needsSpawn) reset();
  } else updateLobby(null);
  get('race-type').textContent = online.connected ? 'СЕТЕВОЙ ЗАЕЗД' : rival ? 'ЗАЕЗД С СОПЕРНИКОМ' : 'ЗАЕЗД НА ВРЕМЯ';
  get('race-position').hidden = online.connected || !rival;
  get('rival-dot').toggleAttribute('hidden', online.connected || !rival);
  document.querySelectorAll('[data-difficulty]').forEach(button => { button.disabled = online.connected; });
  view?.setRival(online.connected ? null : rival?.vehicle);
  if (!online.connected) get('peer-dots').replaceChildren();
}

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
  if (mode === 'paused') updateMode(pausedFrom);
  else if (mode === 'countdown' || mode === 'running') {
    pausedFrom = mode;
    updateMode('paused');
    message.querySelector('[data-pause="resume"]').focus({ preventScroll: true });
  }
}

function changeCamera() {
  cockpit = !cockpit;
  viewport.classList.toggle('cockpit', cockpit);
  get('camera').querySelector('span').textContent = cockpit ? 'ИЗНУТРИ' : 'СЗАДИ';
  view?.snap();
}

let lastCount = -1;
function refreshCountdown() {
  const count = Math.ceil(Math.max(0, countdown));
  if (count === lastCount) return;
  lastCount = count;
  message.innerHTML = `<strong>${count}</strong><span>ПРИГОТОВЬТЕСЬ</span>`;
  audio.note(440);
}

startButton.addEventListener('click', () => mode === 'ready' ? reset('countdown') : togglePause());
get('restart').addEventListener('click', () => reset(mode === 'ready' ? 'ready' : 'countdown'));
get('sound').addEventListener('click', () => {
  audio.setEnabled(!audio.enabled);
  get('sound').setAttribute('aria-pressed', audio.enabled);
  get('sound').innerHTML = icon(audio.enabled ? volumeIcon : muteIcon);
});
get('camera').addEventListener('click', changeCamera);
get('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await viewport.requestFullscreen();
  } catch {
    viewport.classList.toggle('expanded');
  }
});
carButtons.forEach((button, i) => button.addEventListener('click', () => chooseSetup(i, tireIndex)));
tireButtons.forEach((button, i) => button.addEventListener('click', () => chooseSetup(carIndex, i)));

document.querySelectorAll('.race-settings [data-mode]').forEach(button => button.addEventListener('click', () => {
  transmission = button.dataset.mode;
  vehicle.transmission = transmission;
  if (transmission === 'auto' && vehicle.selectedGear < 1) {
    vehicle.selectedGear = 1;
    vehicle.gear = 1;
  }
  document.querySelectorAll('.race-settings [data-mode]').forEach(option =>
    option.setAttribute('aria-pressed', option === button));
  get('gear-mode').textContent = transmission === 'auto' ? 'АВТО' : 'РУЧ.';
  get('touch-shift').hidden = transmission !== 'manual';
}));

get('stability').addEventListener('click', () => {
  tuning.stability = !tuning.stability;
  vehicle.stability = tuning.stability;
  get('stability').textContent = tuning.stability ? 'Вкл.' : 'Выкл.';
  get('stability').setAttribute('aria-pressed', tuning.stability);
});

document.querySelectorAll('[data-track]').forEach(button => button.addEventListener('click', () => {
  const axle = button.dataset.track;
  const offset = Math.max(-.15, Math.min(.15, tuning[axle] + Number(button.dataset.direction) * .025));
  if (tuning[axle] === offset) return;
  tuning[axle] = offset;
  chooseSetup(carIndex, tireIndex, true);
}));

document.querySelectorAll('[data-difficulty]').forEach(button => button.addEventListener('click', () => {
  if (difficulty === button.dataset.difficulty) return;
  difficulty = button.dataset.difficulty;
  rival = difficulty === 'off' ? null : new Rival(difficulty);
  view?.setRival(rival?.vehicle);
  document.querySelectorAll('[data-difficulty]').forEach(option =>
    option.setAttribute('aria-pressed', option === button));
  get('race-position').hidden = !rival;
  get('rival-dot').toggleAttribute('hidden', !rival);
  get('race-type').textContent = rival ? 'ЗАЕЗД С СОПЕРНИКОМ' : 'ЗАЕЗД НА ВРЕМЯ';
  reset();
}));

function shift(direction) {
  if (mode !== 'running' && mode !== 'countdown') return;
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
  if (botDialog.open) return;
  if (bindingEdit && (bindingEdit.device === 'key' || event.code === 'Escape')) {
    event.preventDefault();
    if (!event.repeat) finishBinding(event.code === 'Escape' ? null : event.code);
    return;
  }
  if (settingsDialog.open) return;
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
    if (mode === 'ready' && bindings.uses('gas', code)) reset('countdown');
  }
  if (event.repeat) return;
  if (bindings.uses('down', code)) shift(-1);
  if (bindings.uses('up', code)) shift(1);
  if (bindings.uses('camera', code)) changeCamera();
  if (bindings.uses('reset', code)) reset(mode === 'ready' ? 'ready' : 'countdown');
  if (bindings.uses('recenter', code)) recenterCamera();
  if (bindings.uses('pause', code) || code === 'Escape') {
    event.preventDefault();
    if (viewport.classList.contains('expanded')) viewport.classList.remove('expanded');
    else togglePause();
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
    if (mode === 'ready' && button.dataset.key === 'ArrowUp') reset('countdown');
  });
  button.addEventListener('lostpointercapture', () => touchKeys.delete(button.dataset.key));
});

function controllerInput(now) {
  const pad = gamepad.poll(now, bindings.steering.deadZone);
  get('pad-info').hidden = !pad.connected;
  const modal = botDialog.open ? botDialog : settingsDialog.open ? settingsDialog : null;
  app.classList.toggle('gamepad-navigation', pad.connected && (modal || mode === 'ready' || mode === 'paused'));
  if (!pad.connected) return pad;
  const pressed = pad.pressed;
  if (bindingEdit) {
    if (bindingEdit.device === 'pad' && pad.captured) finishBinding(pad.captured);
    return { ...pad, values: {} };
  }
  if (modal) {
    if (pressed('b') || pressed('start')) modal.close();
    else navigateButtons(modal, pad, modal.querySelector('[autofocus]'));
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('recenter', pad)) recenterCamera();
  if (bindings.padPressed('pause', pad) || pressed('back') || (pressed('b') && !Object.keys(bindings.defaults).some(action => bindings.get(action, 'pad') === 'b'))) {
    audio.unlock();
    if (pressed('back') && (document.fullscreenElement || viewport.classList.contains('expanded'))) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      viewport.classList.remove('expanded');
    }
    if (mode === 'ready' && bindings.padPressed('pause', pad)) reset('countdown');
    else if (mode !== 'ready') togglePause();
    if (mode === 'ready' || mode === 'paused') {
      const focus = pressed('back') ? carButtons[carIndex] : message.querySelector('[data-pause]') ?? startButton;
      focus.focus();
    } else viewport.scrollIntoView({ block: 'nearest' });
    return pad;
  }

  if (bindings.padPressed('camera', pad)) changeCamera();
  if (bindings.padPressed('reset', pad)) reset(mode === 'ready' ? 'ready' : 'countdown');
  if (mode === 'ready' || mode === 'paused') {
    const menu = document.fullscreenElement || (viewport.classList.contains('expanded') ? viewport : app);
    if (navigateButtons(menu, pad, startButton)) return { ...pad, values: {} };
  } else {
    if (bindings.padPressed('down', pad)) shift(-1);
    if (bindings.padPressed('up', pad)) shift(1);
  }
  return pad;
}

function navigateButtons(menu, pad, fallback) {
  const activate = pad.pressed('a');
  if (!pad.move && !activate) return false;
  const options = [...menu.querySelectorAll('button:not(:disabled):not([data-key]):not([data-shift])')]
    .filter(button => button.getClientRects().length);
  const current = options.indexOf(document.activeElement);
  if (pad.move && options.length) {
    const next = current < 0 ? 0 : (current + pad.move + options.length) % options.length;
    options[next].focus();
  }
  if (activate) {
    audio.unlock();
    (options.includes(document.activeElement) ? document.activeElement : fallback).click();
  }
  return activate;
}

function readInputs(pad) {
  if (settingsDialog.open || botDialog.open) return neutralInput;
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
    gridProgress += delta;
  }
  previousSample = point.index;
  if (!timing && progress >= finishOffset) {
    timing = true;
    progress -= finishOffset;
  } else if (timing && progress >= lapSamples) {
    if (!best || elapsed < best) {
      best = elapsed;
      try { localStorage.setItem(bestKey(), String(best)); } catch { /* Session-only record */ }
    }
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

function updateHud() {
  const diagnostic = online.diagnostics.latest;
  if (diagnostic) get('diagnostic-summary').textContent =
    `RTT ${diagnostic.rttMs ?? '—'} мс · С последнего снимка: ${diagnostic.snapshotAgeMs === null ? '—' : Math.round(diagnostic.snapshotAgeMs) + ' мс'}`;
  get('boost-level').textContent = Math.round(vehicle.boost);
  get('speed').textContent = String(Math.round(vehicle.speed * 3.6)).padStart(3, '0');
  get('gear').textContent = vehicle.gear < 0 ? 'R' : vehicle.gear === 0 || (transmission === 'auto' && vehicle.speed < .35) ? 'N' : vehicle.gear;
  get('time').textContent = timeFormat(elapsed);
  get('best').textContent = best ? timeFormat(best) : '—';
  get('lap').textContent = String(lap).padStart(2, '0');
  get('accel').textContent = (vehicle.ax / 9.81).toFixed(2);
  get('lateral').textContent = (Math.abs(vehicle.ay) / 9.81).toFixed(2);
  rpmBars.forEach((bar, i) => bar.classList.toggle('lit', i < vehicle.rpm / 7900 * rpmBars.length));
  vehicle.wheels.forEach((wheel, i) => {
    loadBars[i].querySelector('b').style.width = `${Math.min(100, wheel.load / (vehicle.spec.mass * 9.81 * .45) * 100)}%`;
    loadBars[i].title = `${Math.round(wheel.load)} Н · ${Math.round(wheel.grip * 100)}% сцепления`;
  });
  const [x, y] = trackMap(vehicle.x, vehicle.z);
  get('map-dot').setAttribute('cx', x);
  get('map-dot').setAttribute('cy', y);
  updatePeerMap();
  if (rival && !online.connected) {
    const [rx, ry] = trackMap(rival.vehicle.x, rival.vehicle.z);
    get('rival-dot').setAttribute('cx', rx);
    get('rival-dot').setAttribute('cy', ry);
    get('position').textContent = gridProgress >= rival.progress ? '1 / 2' : '2 / 2';
  }
}

function markNetworkHitch() {
  const latest = online.diagnostics.snapshot;
  online.diagnostics.event('player-mark', {
    sequence: latest?.sequence, serverMs: latest?.time, speedKmh: Math.round(vehicle.speed * 3.6),
  });
  get('diag-status').textContent = 'Момент отмечен. Скачай лог после заезда.';
}

get('diag-mark').addEventListener('click', markNetworkHitch);
get('diag-export').addEventListener('click', async event => {
  const button = event.currentTarget;
  button.disabled = true;
  const status = get('diag-status');
  status.textContent = 'Собираю данные клиента и сервера…';
  try {
    const { report, included } = await online.exportDiagnostics();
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
  if (mode === 'countdown') {
    countdown -= dt;
    if (countdown <= 0) {
      updateMode('running');
      message.innerHTML = '<strong>СТАРТ</strong>';
      message.hidden = false;
      notice = .65;
      audio.note(880, .22);
    } else refreshCountdown();
  }
  const running = mode === 'running';
  if (running || online.connected) {
    accumulator += dt;
    while (accumulator >= stepTime) {
      vehicle.step(running ? input : neutralInput, course);
      if (running) {
        if (!online.connected) rival?.step();
        updateLap(stepTime);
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
  if (online.connected || online.diagnostics.player !== undefined) {
    online.sampleDiagnostics(now, frameMs, { track: trackId, mode: drivingMode, car: carIndex,
      speedKmh: Math.round(vehicle.speed * 3.6), revision: online.revision });
  }
  audio.update(vehicle, running);
  view?.draw(vehicle, cockpit, running && vehicle.braking, dt,
    running || online.connected || now < lookSettlesUntil,
    rival, online.peers, cameraLook);
  if ((hudWait -= dt) <= 0) {
    hudWait = .06;
    updateHud();
  }
  requestAnimationFrame(frame);
}
chooseSetup(carIndex, tireIndex, true);
refreshBindings();
updateHud();
if (autoOnline && view) online.connect('');
requestAnimationFrame(frame);
