import '@fontsource-variable/roboto-condensed';
import '@fontsource-variable/roboto-mono';
import './style.css';
import checkIcon from 'lucide/icons/check.svg?raw';
import videoIcon from 'lucide/icons/video.svg?raw';
import expandIcon from 'lucide/icons/maximize.svg?raw';
import collapseIcon from 'lucide/icons/minimize.svg?raw';
import playIcon from 'lucide/icons/play.svg?raw';
import circleIcon from 'lucide/icons/circle-dot.svg?raw';
import volumeIcon from 'lucide/icons/volume-2.svg?raw';
import muteIcon from 'lucide/icons/volume-x.svg?raw';
import leftIcon from 'lucide/icons/chevron-left.svg?raw';
import rightIcon from 'lucide/icons/chevron-right.svg?raw';
import { cars, compounds, maxSteerAngle, stepTime, Vehicle } from './physics.js';
import { course, defaultTrack, finish, lapLength, samples, selectTrack, start, trackBounds, trackId, tracks } from './course.js';
import { carImages, createView } from './scene.js';
import { difficultyOptions } from './rival.js';
import { RaceAudio } from './audio.js';
import { GamepadInput } from './gamepad.js';
import { actions, Bindings, steeringCurve } from './bindings.js';
import { drivingMode, modes, selectMode } from './arcade.js';
import { OnlineSession } from './online.js';
import { gridSpawn, neutralInput, raceCountdownMs } from './network-state.js';
import { enableHudPositioning } from './hud-position.js';
import { SpinDetector } from './spin-detector.js';
import { driverName, nicknameLength, normalizeNickname } from './nickname.js';
import { GhostLap, sampleGhost } from './ghost-lap.js';
import { loadGhost, saveBestGhost } from './ghost-storage.js';
import { LapTimer } from './lap-timer.js';
import { createLapProfile, validLapProfile } from './lap-profile.js';

const app = document.querySelector('#app');
const autoOnline = document.querySelector('meta[name="apex-online"]')?.content === 'same-origin';
const clientBuild = document.querySelector('meta[name="apex-client-build"]')?.content;
const browserUpdates = document.querySelector('meta[name="apex-browser-updates"]')?.content === 'enabled';
const icon = (svg) => svg.replace('<svg', '<svg aria-hidden="true"');
const apexMark = '<svg class="apex-mark" aria-hidden="true" viewBox="0 0 35 31"><path fill="currentColor" d="M0 28 15.7 2h8.4L8.4 28zm14 0 8.1-13.4L30.3 28zM24.2 4l10.4 18.2h-7.3l-6.8-12z"/></svg>';
let projectMap;
function updateProjection() {
  const [minX, maxX, minZ, maxZ] = trackBounds;
  const scale = Math.min(105 / (maxX - minX), 91 / (maxZ - minZ));
  projectMap = (x, z) => [58 + (x - (minX + maxX) / 2) * scale, 52 + (z - (minZ + maxZ) / 2) * scale];
}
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
const settingsTabs = { controls: 'Управление', camera: 'Камера', display: 'Интерфейс', network: 'Сеть' };
const percentage = value => `${value}%`;
const meters = value => `${value.toLocaleString('ru')} м`;
const cameraControls = [
  { key: 'lookSpeed', label: 'Чувствительность обзора', min: .25, max: 3, step: .25, initial: 1, format: value => `${value.toLocaleString('ru')}×` },
  { key: 'distance', label: 'Расстояние камеры сзади', min: 3, max: 11, step: .1, initial: 6.1, format: meters },
  { key: 'speedPullback', label: 'Дополнительное отдаление на скорости', min: 0, max: 4, step: .1, initial: 1, format: meters },
];
const brakeControl = { key: 'brakeCurve', label: 'Кривая тормоза', min: 0, max: 100, step: 5, initial: 40, format: percentage };
const ghostTransparencyControl = { key: 'ghostTransparency', label: 'Прозрачность призрака', min: 0, max: 100, step: 1, initial: 68 };
const rangeMarkup = ({ key, label, min, max, step = 5, initial }) => `
  <div class="setting-range">
    <label for="${key}">${label}</label><output id="${key}-value" for="${key}"></output>
    <input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${initial}">
  </div>`;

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
const lapProfile = validLapProfile(playerSettings.lapProfile) ? playerSettings.lapProfile : createLapProfile();
if (lapProfile !== playerSettings.lapProfile) savePlayerSettings({ lapProfile });
selectTrack(!autoOnline && Object.hasOwn(tracks, playerSettings.offlineTrack) ? playerSettings.offlineTrack : defaultTrack);
if (!autoOnline) selectMode(playerSettings.offlineMode);
updateProjection();
if (Number.isInteger(playerSettings.botCar) && cars[playerSettings.botCar]) botCar = playerSettings.botCar;
if (botLevels.includes(playerSettings.botLevel)) botLevel = playerSettings.botLevel;

app.innerHTML = `
<main class="play-screen">
      <div class="viewport" id="viewport">
        <canvas id="track" aria-label="Трёхмерный вид трассы"></canvas>
        <div class="vignette"></div>
        <div class="driver-labels" id="driver-labels" aria-hidden="true"></div>
        <div class="hud-top">
          <div class="lap-summary">
            <div class="lap-clock">
              <div><span class="eyebrow">КРУГ <b id="lap">01</b></span><strong id="time">00:00.000</strong></div>
              <div class="best" title="Твой лучший круг на этой трассе от линии до линии"><span class="eyebrow">ЛИЧНЫЙ</span><strong id="best">—</strong></div>
            </div>
            <div class="track-record">
              <span class="eyebrow">РЕКОРД ТРАССЫ</span>
              <strong id="track-record-time">—</strong><bdi id="track-record-name" hidden></bdi>
            </div>
            <div class="lap-status" id="lap-status" role="status" hidden></div>
          </div>
          <div class="view-tools">
            <button type="button" id="camera" title="Сменить камеру (C)" aria-label="Сменить камеру">${icon(videoIcon)} <span>СЗАДИ</span></button>
            <button type="button" id="restart" title="Начать заезд (R)" aria-label="Начать заезд">${icon(playIcon)}</button>
            <button type="button" id="sound" title="Звук" aria-label="Звук" aria-pressed="true">${icon(volumeIcon)}</button>
            <button type="button" id="menu-toggle" title="Меню паузы (Q)" aria-label="Меню паузы (Q)" aria-expanded="false" aria-controls="pause-menu" aria-haspopup="dialog">Q</button>
            <button type="button" id="fullscreen" title="Полноэкранный режим" aria-label="Полноэкранный режим">${icon(expandIcon)}</button>
          </div>
        </div>
        <div class="spin-indicator" id="spin-indicator" aria-hidden="true" hidden></div>
        <aside class="race-results" id="race-results" aria-label="Результаты заезда" hidden>
          <h2>Финиш</h2>
          <ol id="finish-order" aria-live="polite"></ol>
        </aside>
        <div id="race-message" class="race-message" aria-live="polite" hidden></div>
        <p class="connection-banner" id="connection-banner" role="status" ${autoOnline ? '' : 'hidden'}>Подключение…</p>
        <div id="graphics-error" class="race-message" hidden>Для запуска 3D-трассы включите WebGL в браузере.</div>
        <div class="boost-hud" id="boost-hud" hidden>БУСТ <strong id="boost-level">100</strong></div>
        <div class="minimap movable-hud" id="minimap" role="group" tabindex="0" aria-label="Мини-карта. Перетащи мышью или перемещай стрелками" title="Перетащи мини-карту">
          <svg viewBox="0 0 116 104" role="img" aria-label="Положение автомобиля на трассе">
            <path id="map-outer" class="map-outer" d="${trackPath()}"/><path id="map-path" class="map-path" d="${trackPath()}"/>
            <circle id="map-start" cx="${trackMap(finish.x, finish.z)[0]}" cy="${trackMap(finish.x, finish.z)[1]}" r="2.2" fill="#f5eee8"/>
            <g id="peer-dots"></g>
            <circle id="map-ghost" r="3.2" hidden/>
            <circle id="map-dot" r="3.6"/>
          </svg>
          <span id="map-label">${tracks[trackId].mapName}</span>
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
          <div class="pause-sidebar">
            <div class="wordmark">${apexMark}<span>APEX<span class="brand-accent">/</span>CIRCUIT</span></div>
            <h2 id="pause-title">Пауза</h2>
            <span id="race-type">ЗАЕЗД НА ВРЕМЯ</span>
            <div class="pause-actions">
              <button type="button" class="primary" id="pause-resume" autofocus>Продолжить</button>
              <button type="button" class="small-toggle" id="start">${icon(playIcon)} <span>Начать заезд</span></button>
              <button type="button" class="small-toggle" data-pause-page="quick" aria-pressed="true">Болид и трасса</button>
              <button type="button" class="small-toggle" data-pause-page="settings" aria-pressed="false">Настройки</button>
            </div>
            <div class="ghost-menu">
              <button type="button" class="small-toggle" id="ghost-toggle" aria-pressed="true">Призрак лучшего круга</button>
              <span id="ghost-summary" role="status"></span>
            </div>
            <p class="pause-version" ${autoOnline ? '' : 'hidden'}>
              <a href="/version" target="_blank" rel="noopener">Версия сервера <code id="server-build"></code></a>
              <time id="deployment-time" hidden></time>
              <span id="old-client-build" hidden></span>
            </p>
          </div>
          <div class="pause-content" id="pause-content">
            <div class="pause-quick" id="pause-quick">
              <section class="pause-settings race-settings" id="pause-car" aria-labelledby="pause-car-title">
                <h3 id="pause-car-title">Болид</h3>
                <div class="garage-content">
                  <div class="subheading"><h4>АВТОМОБИЛЬ</h4></div>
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
                    <div class="subheading"><h4>КОМПЛЕКТ ШИН</h4></div>
                    <div class="tire-options" aria-label="Выбор шин">${compounds.map((tire, i) => `
                      <button type="button" data-tire="${i}" aria-pressed="${i === 0}" title="${tire.detail}">${icon(circleIcon)} ${tire.name}</button>`).join('')}
                    </div>
                    <div class="tire-grip"><span>СЦЕПЛЕНИЕ <strong id="grip">1.04 μ</strong></span><div><i id="grip-bar"></i></div></div>
                    <p class="tire-description" id="tire-detail">${compounds[0].detail}</p>
                  </div>
                  <div class="balance">
                    <div class="subheading"><h4>РАЗВЕСОВКА</h4></div>
                    <div class="balance-bar"><i id="balance-bar"></i></div>
                    <div class="balance-labels"><span>ПЕРЕД <b id="balance-front">53%</b></span><span><b id="balance-rear">47%</b> ЗАД</span></div>
                  </div>
                </div>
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
                <details class="vehicle-telemetry"><summary>Телеметрия</summary>
                  <div class="telemetry">
                    <div class="reading"><span>ПРОДОЛЬНАЯ</span><strong><b id="accel">0.00</b> <small>G</small></strong></div>
                    <div class="reading"><span>БОКОВАЯ</span><strong><b id="lateral">0.00</b> <small>G</small></strong></div>
                    <div class="reading tires-live"><span>НАГРУЗКА КОЛЁС</span><div id="loads">${['ПЛ', 'ПП', 'ЗЛ', 'ЗП'].map(label => `<div><span>${label}</span><i><b></b></i></div>`).join('')}</div></div>
                  </div>
                </details>
              </section>
              <section class="pause-settings race-settings" id="pause-lobby" aria-labelledby="pause-lobby-title">
                <h3 id="pause-lobby-title">Трасса и режим</h3>
                <div class="current-track">
                  <strong id="track-title">${tracks[trackId].title}</strong>
                  <span id="track-description">${tracks[trackId].description}</span>
                  <span id="track-distance">${lapDistance()}</span>
                </div>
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
            </div>
            <div class="pause-preferences" id="pause-preferences" hidden>
              <div class="settings-tabbar">
                <kbd class="pad-tab-hint" id="pad-tab-previous" hidden>LB</kbd>
                <div class="settings-tabs" id="settings-tabs" role="tablist" aria-label="Настройки игры">
                  ${Object.entries(settingsTabs).map(([key, label]) => `<button type="button" id="tab-${key}" role="tab"
                    aria-controls="settings-${key}" aria-selected="false" tabindex="-1" data-settings-tab="${key}">${label}</button>`).join('')}
                </div>
                <kbd class="pad-tab-hint" id="pad-tab-next" hidden>RB</kbd>
              </div>
              <section class="settings-panel" id="settings-controls" role="tabpanel" aria-labelledby="tab-controls" hidden>
                <div class="steering-settings">
                  <div class="subheading"><h4>РУЛЬ ГЕЙМПАДА</h4></div>
                  <div class="steering-options">${[['curve', 'Кривая руля', .05], ['deadZone', 'Мёртвая зона', .02]].map(([key, label, step]) =>
                    `<div class="axle-row"><span>${label}</span><button type="button" class="small-toggle" data-steering="${key}" data-step="${-step}" aria-label="${label}: уменьшить">−</button>
                      <output id="steering-${key}">—</output><button type="button" class="small-toggle" data-steering="${key}" data-step="${step}" aria-label="${label}: увеличить">+</button></div>`).join('')}</div>
                </div>
                ${rangeMarkup(brakeControl)}
                <p class="range-hint">0% — линейный отклик. При большем значении лёгкое нажатие даёт меньше тормозного усилия.</p>
                <p class="stunt-hint" id="stunt-hint" hidden></p>
                <div class="binding-area">
                  <div class="binding-head"><span>ДЕЙСТВИЕ</span><span>КЛАВИАТУРА</span><span>ГЕЙМПАД</span></div>
                  <div id="binding-list"></div>
                  <button class="small-toggle" type="button" id="bindings-reset">Сбросить управление режима</button>
                </div>
              </section>
              <section class="settings-panel" id="settings-camera" role="tabpanel" aria-labelledby="tab-camera" hidden>
                <div class="tire-options" aria-label="Вид камеры">
                  <button type="button" data-camera="chase" aria-pressed="true">От третьего лица</button>
                  <button type="button" data-camera="cockpit" aria-pressed="false">Из кабины</button>
                </div>
                ${cameraControls.map(rangeMarkup).join('')}
              </section>
              <section class="settings-panel" id="settings-display" role="tabpanel" aria-labelledby="tab-display" hidden>
                <div class="nickname-setting">
                  <label for="nickname">Ник игрока</label>
                  <input id="nickname" type="text" maxlength="${nicknameLength * 2}" autocomplete="off" spellcheck="false" placeholder="Игрок">
                </div>
                <div class="interface-actions">
                  <button type="button" class="small-toggle" id="sound-setting" aria-pressed="true">Звук</button>
                  <button type="button" class="small-toggle" id="fullscreen-setting">Полноэкранный режим</button>
                </div>
                ${rangeMarkup(ghostTransparencyControl)}
                <div>
                  <div class="subheading"><h4>МИНИ-КАРТА</h4></div>
                  <div class="minimap-controls">${minimapControls.map(rangeMarkup).join('')}
                    <button type="button" class="small-toggle" id="minimap-reset">Вернуть мини-карту вправо</button>
                  </div>
                </div>
                <div>
                  <button type="button" class="small-toggle" id="speedometer-reset">Вернуть спидометр вниз</button>
                </div>
              </section>
              <section class="settings-panel" id="settings-network" role="tabpanel" aria-labelledby="tab-network" hidden>
                <div class="interface-actions" ${browserUpdates ? '' : 'hidden'}>
                  <button type="button" class="small-toggle" id="check-update">Проверить обновления</button>
                  <button type="button" class="small-toggle" id="reload-update" hidden>Перезагрузить игру</button>
                  <p id="update-status" class="update-status" role="status"></p>
                </div>
                <section class="online-settings" aria-label="Сетевая игра">
                  <div class="subheading"><h3>СЕТЕВАЯ ИГРА</h3><span id="net-status" role="status">${autoOnline ? 'Подключение…' : 'Одиночный режим'}</span></div>
                  <form class="network-form" id="net-form" ${autoOnline ? 'hidden' : ''}>
                    <input id="net-address" ${autoOnline ? 'hidden' : ''} type="text" inputmode="url" autocapitalize="off" spellcheck="false" aria-label="Адрес сервера" placeholder="Адрес сервера или текущий сайт">
                    <button type="submit" id="net-action">Подключиться</button>
                  </form>
                </section>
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
</main>`;

const get = (id) => document.getElementById(id);
const viewport = get('viewport');
const nicknameInput = get('nickname');
const netAddress = get('net-address');
netAddress.value = typeof playerSettings.netAddress === 'string' ? playerSettings.netAddress : '';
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
const ghostToggle = get('ghost-toggle');
const ghostSummary = get('ghost-summary');
const ghostDot = get('map-ghost');
const menuToggle = get('menu-toggle');
const message = get('race-message');
const rpmBars = [...get('rpm').children];
const brakeMeter = get('brake-meter');
const gasMeter = get('gas-meter');
const steeringMeter = get('steering-meter');
const loadBars = [...get('loads').children];
const carButtons = [...document.querySelectorAll('[data-car]')];
const tireButtons = [...document.querySelectorAll('[data-tire]')];
const pauseMenu = get('pause-menu');
const botDialog = get('bot-dialog');
const dialogs = [botDialog, pauseMenu];
let cursorTimer;
function revealCursor(buttons = 0) {
  clearTimeout(cursorTimer);
  viewport.classList.remove('cursor-idle');
  if (!buttons && !dialogs.some(dialog => dialog.open)) {
    cursorTimer = setTimeout(() => viewport.classList.add('cursor-idle'), 2000);
  }
}
for (const type of ['pointermove', 'pointerdown', 'pointerup', 'pointercancel']) {
  viewport.addEventListener(type, event => {
    if (event.pointerType === 'mouse') revealCursor(event.buttons);
  }, { passive: true });
}
revealCursor();
const keys = new Set();
const audio = new RaceAudio();
audio.enabled = playerSettings.sound !== false;
const gamepad = new GamepadInput();
const online = new OnlineSession(updateConnection, autoOnline, updateLobby, receiveLap);
const bindings = new Bindings();
const touchKeys = new Set();
let bindingEdit = null;
const cameraLook = { yaw: 0, pitch: 0 };
let brakeResponse = brakeControl.initial / 100;
let pausePage = 'quick';
let settingsTab = Object.hasOwn(settingsTabs, playerSettings.settingsTab) ? playerSettings.settingsTab : 'controls';
let lookSettlesUntil = 0;
let wasOnline = false;
let hasJoinedOnline = false;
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
let lapClock = 0;
let lapTimer;
let lapPendingUntil = 0;
let lastLapConfirmation = -Infinity;
let bestMs = 0;
const personalBests = {};
let pausedFrom = 'running';
let notice = 0;
let showGhost = playerSettings.showGhost !== false;
let ghostRacePending = false;
let ghostLap = null;
let ghostReference = null;
let ghostCar = null;
let ghostStorageError = false;
const bestGhosts = new Map();

try {
  view = createView(get('track'), get('driver-labels'));
} catch (error) {
  console.error(error);
  get('graphics-error').hidden = false;
  startButton.disabled = true;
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
const ghostKey = () => `${trackId}:${drivingMode}`;

function updateGhostMenu() {
  const best = bestGhosts.get(ghostKey());
  ghostToggle.setAttribute('aria-pressed', showGhost);
  const summary = best ? `${timeFormat(best.elapsedMs / 1000)} · ${best.car}` : 'Первый полный круг создаст призрака.';
  ghostSummary.textContent = ghostStorageError ? `${summary} Хранилище браузера недоступно.` : summary;
}

function adoptGhost(key, record) {
  if (record && record.elapsedMs < (bestGhosts.get(key)?.elapsedMs ?? Infinity) &&
      cars.some(car => car.name === record.car) && compounds.some(tire => tire.name === record.tire) &&
      Number.isFinite(record.front) && Number.isFinite(record.rear)) {
    bestGhosts.set(key, record);
  }
  if (key === ghostKey()) updateGhostMenu();
}

async function loadTrackGhost() {
  const key = ghostKey();
  updateGhostMenu();
  try {
    const record = await loadGhost(key);
    ghostStorageError = false;
    adoptGhost(key, record);
  } catch {
    ghostStorageError = true;
    updateGhostMenu();
  }
}

function clearGhostRace() {
  ghostRacePending = false;
  ghostLap = ghostReference = ghostCar = null;
}

function beginGhostLap() {
  if (!ghostRacePending) return;
  ghostRacePending = false;
  ghostLap = new GhostLap(vehicle, { car: cars[carIndex].name, tire: compounds[tireIndex].name,
    front: tuning.front, rear: tuning.rear });
  ghostReference = bestGhosts.get(ghostKey());
  if (ghostReference) {
    const { car, tire, front, rear } = ghostReference;
    ghostCar = new Vehicle(cars.find(spec => spec.name === car), compounds.find(compound => compound.name === tire), start,
      'auto', { front, rear });
  }
}

async function recordGhost(key, candidate) {
  adoptGhost(key, candidate);
  try {
    const best = await saveBestGhost(key, candidate);
    ghostStorageError = false;
    adoptGhost(key, best);
  } catch {
    ghostStorageError = true;
    updateGhostMenu();
  }
}

ghostToggle.addEventListener('click', () => {
  showGhost = !showGhost;
  savePlayerSettings({ showGhost });
  updateGhostMenu();
  view?.snap();
});

function rememberBest(track, elapsedMs) {
  if (!Object.hasOwn(tracks, track) || !validLap(elapsedMs)) return;
  const saved = readPlayerSettings().trackBests;
  const cached = validLap(saved?.[track]) ? saved[track] : Infinity;
  const lapMs = Math.min(elapsedMs, cached, personalBests[track] ?? Infinity);
  personalBests[track] = lapMs;
  if (track === trackId) bestMs = lapMs;
  if (lapMs < cached) savePlayerSettings({ trackBests: { ...saved, [track]: lapMs } });
}

function showLapStatus(text = '') {
  const status = get('lap-status');
  status.hidden = !text;
  status.textContent = text;
}

function receiveLap(track, best, completed) {
  rememberBest(track, best);
  if (!completed || track !== trackId || !validLap(completed.elapsedMs) ||
      (completed.rulesRevision !== undefined && completed.rulesRevision !== online.lobby?.rulesRevision)) return;
  lastLapConfirmation = performance.now();
  lapPendingUntil = 0;
  showLapStatus(`Круг засчитан · ${timeFormat(completed.elapsedMs / 1000)}`);
}

function resetLapTiming() {
  lap = 1;
  lapClock = 0;
  lapPendingUntil = 0;
  lastLapConfirmation = -Infinity;
  lapTimer = new LapTimer();
  lapTimer.observe(vehicle.x, vehicle.z, lapClock);
  showLapStatus();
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
  const starting = mode === 'countdown' || (mode === 'paused' && pausedFrom === 'countdown');
  startButton.disabled = !view || starting || (autoOnline && !hasJoinedOnline);
  const restart = get('restart');
  restart.disabled = startButton.disabled;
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

function reset(next = mode) {
  bindingEdit = null;
  spinDetector.reset();
  spinIndicator.hidden = true;
  spinIndicatorUntil = 0;
  clearGhostRace();
  ghostRacePending = next === 'countdown';
  if (ghostRacePending) loadTrackGhost();
  const spawn = online.connected ? gridSpawn(online.slot) : start;
  vehicle.reset(spawn);
  online.reset({ car: carIndex, tire: tireIndex, front: tuning.front, rear: tuning.rear });
  lastAudioGear = vehicle.gear;
  view?.snap();
  resetLapTiming();
  notice = 0;
  countdown = raceCountdownMs / 1000;
  if (next !== 'paused' || mode !== 'paused') updateMode(next);
}

function updateTrackLabels() {
  const track = tracks[trackId];
  get('track-title').textContent = track.title;
  get('track-description').textContent = track.description;
  get('track-distance').textContent = lapDistance();
  get('map-label').textContent = track.mapName;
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
    loadTrackGhost();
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
  const rows = entries.map(({ id, name, bot, elapsedMs, lapMs }) => {
    const row = document.createElement('li');
    const driver = document.createElement('bdi');
    const time = document.createElement('time');
    const self = id === online.id;
    row.classList.toggle('self', self);
    driver.textContent = self ? 'Ты' : bot ? `Бот ${id}` : driverName(name, id);
    time.textContent = `Заезд ${timeFormat(elapsedMs / 1000)}`;
    row.append(driver, time);
    if (validLap(lapMs)) {
      const lapTime = document.createElement('small');
      lapTime.textContent = `Круг ${timeFormat(lapMs / 1000)}`;
      row.append(lapTime);
    }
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
  else {
    updateSettings(track ?? trackId, rules ?? drivingMode);
    savePlayerSettings({ offlineTrack: trackId, offlineMode: drivingMode });
  }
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
    savePlayerSettings({ botCar, botLevel });
    button.parentElement.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', false);
    button.setAttribute('aria-pressed', true);
  });
}
get('bot-add').addEventListener('click', () => online.send('lobby', {
  action: 'add-bot', car: botCar, difficulty: botLevel,
}));
menuToggle.addEventListener('click', () => togglePause());
get('pause-resume').addEventListener('click', () => pauseMenu.close());
pauseMenu.addEventListener('close', () => {
  cancelBindingEdit();
  revealCursor();
  if (!pauseMenu.open && mode === 'paused') updateMode(pausedFrom);
});

function updateConnection(state, message) {
  const connecting = state === 'connecting';
  netAddress.disabled = connecting || online.connected;
  get('net-action').textContent = autoOnline ? 'Повторить подключение' :
    connecting ? 'Отменить' : online.connected ? 'Выйти' : 'Подключиться';
  if (autoOnline) {
    get('net-form').hidden = state !== 'offline';
    if (!online.connected && !hasJoinedOnline) keys.clear();
  }
  get('net-status').textContent = connecting ? 'Подключение…' : online.connected ? 'На сервере' : message;
  const banner = get('connection-banner');
  banner.hidden = online.connected;
  if (!banner.hidden) banner.textContent = get('net-status').textContent;
  if (connecting || (!online.connected && !wasOnline)) return;
  wasOnline = online.connected;
  if (online.connected) {
    hasJoinedOnline = true;
    online.send('lap-profile', { profile: lapProfile });
    online.send('nickname', { nickname });
  } else {
    updateLobby(null);
    resetLapTiming();
    clearGhostRace();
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
  if (event.key === 'Enter' && !event.isComposing) nicknameInput.blur();
});

get('net-form').addEventListener('submit', event => {
  event.preventDefault();
  if (online.socket) online.disconnect();
  else {
    if (!autoOnline) savePlayerSettings({ netAddress: netAddress.value.trim() });
    online.connect(autoOnline ? '' : netAddress.value);
  }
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

function openPause() {
  if (!pauseMenu.open) {
    if (mode !== 'paused') pausedFrom = mode;
    keys.clear();
    touchKeys.clear();
    updateMode('paused');
    showPausePage('quick');
    pauseMenu.showModal();
    revealCursor();
  }
}

function togglePause() {
  if (pauseMenu.open) pauseMenu.close();
  else openPause();
}

function showPausePage(page) {
  cancelBindingEdit();
  pausePage = page;
  get('pause-quick').hidden = page !== 'quick';
  get('pause-preferences').hidden = page !== 'settings';
  document.querySelectorAll('[data-pause-page]').forEach(button => button.setAttribute('aria-pressed', button.dataset.pausePage === page));
  get('pause-content').scrollTop = 0;
}

const tabKeys = Object.keys(settingsTabs);
const tabButtons = [...get('settings-tabs').querySelectorAll('button')];
function showSettingsTab(key, focus = false) {
  cancelBindingEdit();
  if (key !== settingsTab) savePlayerSettings({ settingsTab: key });
  settingsTab = key;
  tabButtons.forEach(button => {
    const selected = button.dataset.settingsTab === key;
    button.setAttribute('aria-selected', selected);
    button.tabIndex = selected ? 0 : -1;
    get(button.getAttribute('aria-controls')).hidden = !selected;
  });
  get('pause-content').scrollTop = 0;
  if (focus) get(`tab-${key}`).focus();
}

function stepSettingsTab(direction) {
  showSettingsTab(tabKeys[(tabKeys.indexOf(settingsTab) + direction + tabKeys.length) % tabKeys.length], true);
}

document.querySelectorAll('[data-pause-page]').forEach(button => button.addEventListener('click', () => showPausePage(button.dataset.pausePage)));
tabButtons.forEach(button => button.addEventListener('click', () => showSettingsTab(button.dataset.settingsTab)));
get('settings-tabs').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Home' || event.key === 'End') showSettingsTab(event.key === 'Home' ? tabKeys[0] : tabKeys.at(-1), true);
  else stepSettingsTab(event.key === 'ArrowLeft' ? -1 : 1);
});
showSettingsTab(settingsTab);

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

async function updateRequest(method = 'GET') {
  const response = await fetch('/api/update', { method, cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error('Update request failed');
  return response.json();
}

get('check-update').addEventListener('click', async event => {
  const button = event.currentTarget;
  const message = get('update-status');
  const reload = get('reload-update');
  const deadline = Date.now() + 600000;
  button.disabled = true;
  reload.hidden = true;
  message.textContent = 'Проверяю main…';
  try {
    let update = await updateRequest('POST');
    while (['checking', 'deploying'].includes(update.status) && Date.now() < deadline) {
      message.textContent = update.status === 'deploying' ? 'Собираю новую версию…' : 'Проверяю main…';
      await new Promise(resolve => setTimeout(resolve, 2500));
      try {
        update = await updateRequest();
      } catch {
        message.textContent = 'Жду ответа сервера после перезапуска…';
      }
    }
    const changed = Boolean(update.build && clientBuild && update.build !== clientBuild);
    reload.hidden = !changed;
    const status = {
      current: 'Уже работает последняя версия.',
      updated: 'Последняя версия установлена.',
      busy: 'Уже запущена другая проверка. Повтори чуть позже.',
      failed: 'Сервер не смог выполнить обновление.',
      unavailable: 'Проверка обновлений недоступна.',
    };
    message.textContent = changed ? `На сервере версия ${update.build.slice(0, 8)}.` :
      status[update.status] ?? 'Проверка ещё выполняется.';
  } catch {
    message.textContent = 'Не удалось запустить проверку.';
  } finally {
    button.disabled = false;
  }
});
get('reload-update').addEventListener('click', () => location.reload());

function changeCamera(next = !cockpit) {
  cockpit = next;
  savePlayerSettings({ cockpit });
  showCameraSetting();
}

function showCameraSetting() {
  viewport.classList.toggle('cockpit', cockpit);
  get('camera').querySelector('span').textContent = cockpit ? 'ИЗНУТРИ' : 'СЗАДИ';
  document.querySelectorAll('[data-camera]').forEach(button => button.setAttribute('aria-pressed', (button.dataset.camera === 'cockpit') === cockpit));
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
  if (startButton.disabled) return;
  if (online.connected) {
    online.send('lobby', { action: 'start-race' });
  } else {
    raceDeadline = null;
    raceRevision = undefined;
    if (pauseMenu.open) pauseMenu.close();
    reset('countdown');
  }
}

startButton.addEventListener('click', startRace);
get('restart').addEventListener('click', startRace);
function showSoundSetting() {
  get('sound').setAttribute('aria-pressed', audio.enabled);
  get('sound').innerHTML = icon(audio.enabled ? volumeIcon : muteIcon);
  get('sound-setting').setAttribute('aria-pressed', audio.enabled);
  get('sound-setting').textContent = audio.enabled ? 'Звук включён' : 'Звук выключен';
}

function toggleSound() {
  audio.setEnabled(!audio.enabled);
  savePlayerSettings({ sound: audio.enabled });
  showSoundSetting();
}

get('sound').addEventListener('click', toggleSound);
get('sound-setting').addEventListener('click', toggleSound);
get('camera').addEventListener('click', () => changeCamera());
document.querySelectorAll('[data-camera]').forEach(button => button.addEventListener('click', () => changeCamera(button.dataset.camera === 'cockpit')));
const fullscreenButton = get('fullscreen');
const fullscreenSetting = get('fullscreen-setting');
function updateFullscreenButton() {
  const expanded = document.fullscreenElement === viewport;
  const label = expanded ? 'Выйти из полноэкранного режима' : 'Войти в полноэкранный режим';
  fullscreenButton.title = label;
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.setAttribute('aria-pressed', expanded);
  fullscreenButton.innerHTML = icon(expanded ? collapseIcon : expandIcon);
  fullscreenSetting.textContent = label;
  fullscreenSetting.setAttribute('aria-pressed', expanded);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement === viewport) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await viewport.requestFullscreen();
  } catch { /* The viewport already fills the tab when fullscreen is unavailable. */ }
  updateFullscreenButton();
}

fullscreenButton.addEventListener('click', toggleFullscreen);
fullscreenSetting.addEventListener('click', () => {
  pauseMenu.close();
  toggleFullscreen();
});
fullscreenButton.disabled = fullscreenSetting.disabled = !document.fullscreenEnabled;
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

function wireRange({ key, initial, min, max, format = percentage }, saved, update) {
  const control = get(key);
  control.valueAsNumber = Number.isFinite(saved) ? Math.min(max, Math.max(min, saved)) : initial;
  function apply() {
    const value = control.valueAsNumber;
    const label = format(value);
    get(`${key}-value`).textContent = label;
    control.setAttribute('aria-valuetext', label);
    update(value);
  }
  control.addEventListener('input', apply);
  control.addEventListener('change', () => savePlayerSettings({ [key]: control.valueAsNumber }));
  apply();
}

let previousLookSpeed;
try {
  const saved = Number(localStorage.getItem('apex-look-speed'));
  if (saved >= .25 && saved <= 3) previousLookSpeed = saved;
} catch { /* Session-only setting */ }
for (const control of cameraControls) {
  const { key } = control;
  wireRange(control, playerSettings[key] ?? (key === 'lookSpeed' ? previousLookSpeed : undefined), value => {
    cameraLook[key] = value;
    view?.snap();
  });
}
wireRange(brakeControl, playerSettings.brakeCurve, value => { brakeResponse = value / 100; });

for (const control of minimapControls) {
  const { key, property } = control;
  wireRange(control, playerSettings[key], value => {
    viewport.style.setProperty(property, (key === 'minimapTransparency' ? 100 - value : value) / 100);
  });
}
wireRange(ghostTransparencyControl, playerSettings.ghostTransparency, value => view?.setGhostOpacity(1 - value / 100));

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
  const menuKey = bindings.label('pause', 'key');
  menuToggle.textContent = menuKey;
  menuToggle.title = `Меню паузы (${menuKey})`;
  menuToggle.setAttribute('aria-label', menuToggle.title);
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

function cancelBindingEdit() {
  if (!bindingEdit) return;
  bindingEdit = null;
  refreshBindings();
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
  if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || (event.target instanceof HTMLInputElement && event.target.type === 'text')) return;
  const { code } = event;
  const modal = dialogs.find(dialog => dialog.open);
  if (bindings.uses('pause', code) || (code === 'Escape' && !document.fullscreenElement)) {
    event.preventDefault();
    if (!event.repeat) {
      if (modal === botDialog) botDialog.close();
      else togglePause();
    }
    return;
  }
  if (modal) return;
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
  if (bindings.uses('reset', code)) startRace();
  if (bindings.uses('recenter', code)) recenterCamera();
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  touchKeys.clear();
  if (!online.connected && (mode === 'running' || mode === 'countdown')) openPause();
});
document.addEventListener('visibilitychange', () => {
  keys.clear();
  touchKeys.clear();
  online.setVisibility(!document.hidden);
  if (document.hidden && online.connected) {
    clearGhostRace();
    resetLapTiming();
  }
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
  get('pad-tab-previous').hidden = !pad.connected;
  get('pad-tab-next').hidden = !pad.connected;
  const modal = dialogs.find(dialog => dialog.open);
  app.classList.toggle('gamepad-navigation', pad.connected && (Boolean(modal) || mode === 'ready'));
  if (!pad.connected) return pad;
  const pressed = pad.pressed;
  if (bindingEdit) {
    if (bindingEdit.device === 'pad' && pad.captured) finishBinding(pad.captured);
    return { ...pad, values: {} };
  }
  if (modal) {
    const inSettings = modal === pauseMenu && pausePage === 'settings';
    if (pressed('start') || bindings.padPressed('pause', pad)) modal.close();
    else if (pressed('b')) {
      if (inSettings) {
        showPausePage('quick');
        get('pause-resume').focus();
      } else modal.close();
    } else if (inSettings && (pressed('lb') || pressed('rb'))) stepSettingsTab(pressed('lb') ? -1 : 1);
    else navigateMenu(modal, pad, modal.querySelector('[autofocus]'));
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('fullscreen', pad)) {
    toggleFullscreen();
    return { ...pad, values: {} };
  }
  if (pressed('back')) {
    openPause();
    carButtons[carIndex].focus();
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('pause', pad) || (pressed('b') && !Object.keys(bindings.defaults).some(action => bindings.get(action, 'pad') === 'b'))) {
    audio.unlock();
    togglePause();
    return { ...pad, values: {} };
  }
  if (bindings.padPressed('recenter', pad)) recenterCamera();
  if (bindings.padPressed('camera', pad)) changeCamera();
  if (bindings.padPressed('reset', pad)) startRace();
  if (mode === 'ready') {
    if (navigateMenu(viewport, pad, get('restart'))) return { ...pad, values: {} };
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
  if (pad.horizontalMove && focused.matches('[role="tab"]')) {
    stepSettingsTab(pad.horizontalMove);
    return false;
  }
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
  const options = [...menu.querySelectorAll('button:not(:disabled):not([data-key]):not([data-shift]):not([role="tab"][aria-selected="false"]), input:not(:disabled), summary')]
    .filter(button => button.getClientRects().length);
  const current = options.indexOf(focused);
  if (pad.move && options.length) {
    const next = current < 0 ? 0 : (current + pad.move + options.length) % options.length;
    options[next].focus();
  }
  if (activate) {
    audio.unlock();
    const chosen = options.includes(document.activeElement) ? document.activeElement : fallback;
    if (chosen instanceof HTMLButtonElement || chosen?.matches('summary')) chosen.click();
  }
  return activate;
}

function readInputs(pad) {
  if (dialogs.some(dialog => dialog.open)) return neutralInput;
  const key = action => bindings.keyActive(action, keys);
  const padValue = action => bindings.padValue(action, pad);
  const value = action => Math.max(Number(key(action)), padValue(action));
  const digital = Number(key('right') || touchKeys.has('ArrowRight')) - Number(key('left') || touchKeys.has('ArrowLeft'));
  const brake = Math.max(value('brake'), Number(touchKeys.has('ArrowDown')));
  return {
    throttle: Math.max(value('gas'), Number(touchKeys.has('ArrowUp'))),
    reverse: brake,
    brake: steeringCurve(brake, brakeResponse),
    steer: digital || steeringCurve(padValue('right') - padValue('left'), bindings.steering.curve),
    handbrake: value('slide') > .45,
    jump: value('jump') > .45, boost: value('boost') > .45,
    pitch: value('pitchDown') - value('pitchUp'), roll: value('rollRight') - value('rollLeft'),
    freeRoll: value('freeRoll') > .45,
    lookX: value('lookRight') - value('lookLeft'), lookY: value('lookDown') - value('lookUp'),
  };
}

function updateLap(dt, now) {
  lapClock += dt * 1000;
  const lapMs = lapTimer.observe(vehicle.x, vehicle.z, lapClock);
  if (!validLap(lapMs)) return;
  lap++;
  if (!online.connected) {
    rememberBest(trackId, lapMs);
    showLapStatus(`Круг засчитан · ${timeFormat(lapMs / 1000)}`);
  } else if (now - lastLapConfirmation > 1200) {
    lapPendingUntil = now + 4000;
    showLapStatus('Ждём подтверждения круга…');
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

function updateHud(input = neutralInput, ghost = null) {
  const diagnostic = online.diagnostics?.latest;
  if (diagnostic) get('diagnostic-summary').textContent =
    `RTT ${diagnostic.rttMs ?? '—'} мс · С последнего снимка: ${diagnostic.snapshotAgeMs === null ? '—' : Math.round(diagnostic.snapshotAgeMs) + ' мс'}`;
  get('boost-level').textContent = Math.round(vehicle.boost);
  get('speed').textContent = String(Math.round(vehicle.speed * 3.6)).padStart(3, '0');
  get('gear').textContent = vehicle.gear < 0 ? 'R' : vehicle.gear === 0 || (transmission === 'auto' && vehicle.speed < .35) ? 'N' : vehicle.gear;
  get('time').textContent = timeFormat(lapTimer.startedAt === null ? 0 : (lapClock - lapTimer.startedAt) / 1000);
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
  ghostDot.toggleAttribute('hidden', !ghost);
  if (ghost) {
    const [ghostX, ghostY] = trackMap(ghost.x, ghost.z);
    ghostDot.setAttribute('cx', ghostX);
    ghostDot.setAttribute('cy', ghostY);
  }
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
    cameraLook.yaw = (cameraLook.yaw + input.lookX * 2.35 * cameraLook.lookSpeed * dt) % (2 * Math.PI);
    cameraLook.pitch = Math.max(-.52, Math.min(.52, cameraLook.pitch - input.lookY * 1.7 * cameraLook.lookSpeed * dt));
  }
  if (mode === 'countdown' || (mode === 'paused' && pausedFrom === 'countdown' && raceDeadline !== null)) {
    raceDeadline = online.raceDeadline() ?? raceDeadline;
    countdown = raceDeadline === null ? countdown - dt : (raceDeadline - now) / 1000;
    if (countdown <= 0) {
      beginGhostLap();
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
      updateLap(stepTime, now);
      const ghost = ghostLap?.step(vehicle, stepTime * 1000);
      if (ghost) {
        clearGhostRace();
        if (ghost.elapsedMs < (bestGhosts.get(ghostKey())?.elapsedMs ?? Infinity)) recordGhost(ghostKey(), ghost);
      }
      if (running) {
        if (vehicle.gear !== lastAudioGear) {
          audio.note(vehicle.gear > lastAudioGear ? 290 : 185, .075);
          lastAudioGear = vehicle.gear;
        }
        if (spinDetector.step(vehicle, stepTime)) {
          spinIndicator.hidden = false;
          spinIndicatorUntil = now + 2400;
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
  if (lapPendingUntil && now >= lapPendingUntil) {
    lapPendingUntil = 0;
    showLapStatus('Сервер пока не подтвердил круг');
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
  const ghostAt = ghostLap?.playbackMs;
  const replay = showGhost && ghostCar && ghostAt != null && sampleGhost(ghostReference, ghostAt, ghostCar) ? ghostCar : null;
  view?.draw(vehicle, cockpit, running && vehicle.braking, dt,
    running || online.connected || now < lookSettlesUntil,
    online.peers, cameraLook, online.lobby?.names, replay);
  if ((hudWait -= dt) <= 0) {
    hudWait = .06;
    updateHud(running ? input : neutralInput, replay);
  }
  requestAnimationFrame(frame);
}
chooseSetup(carIndex, tireIndex, true);
get('boost-hud').hidden = drivingMode !== 'stunt';
if (!autoOnline) updateMode('running');
showCameraSetting();
showSoundSetting();
showTransmissionSetting();
showStabilitySetting();
if (playerSettings.diagnostics === true) applyDiagnosticsSetting(true);
refreshBindings();
updateHud();
loadTrackGhost();
if (autoOnline && view) online.connect('');
if (autoOnline) refreshVersion();
requestAnimationFrame(frame);
