import { Vector3 } from 'three';
import { samples, trackBounds, finish, trackId, tracks, lapLength, nearest, elevation } from './course.js';
import { drivingMode } from './arcade.js';
import { pace } from './room.js';
import { enableHudPositioning } from './hud-position.js';
import { by, brand } from './menu.js';
import { prefs, save } from './preferences.js';
import camera from 'lucide/icons/video.svg?raw';
import expand from 'lucide/icons/maximize.svg?raw';
import flag from 'lucide/icons/flag.svg?raw';
import sound from 'lucide/icons/volume-2.svg?raw';
export function clock(ms) {
  if (!(ms >= 0) || ms == null) return '—:——.———';
  const n = Math.floor(ms);
  return (
    Math.floor(n / 60000) +
    ':' +
    String(Math.floor(n / 1000) % 60).padStart(2, '0') +
    '.' +
    String(n % 1000).padStart(3, '0')
  );
}
export function layout() {
  document.getElementById('app').innerHTML = `
 <canvas id="road"></canvas>
 <div id="grade"></div>
 <div id="names"></div>
 <div class="top">
  <div class="timing"><div class="brand">${brand}</div><div id="lap" hidden><span>Круг　1 / 1　<i id="sector"></i></span><b id="timer"></b><em id="delta"></em></div>
  <div><span>Личный</span><b id="pb"></b></div><div><span id="recordName">Сервер</span><b id="record"></b></div></div>
  <div class="tools">
  <span id="connection"></span>
  <button title="Начать заезд" id="start">${flag}</button><button title="Камера" id="camera">${camera}</button>
  <button title="Звук" id="audio">${sound}</button><button title="На весь экран" id="full">${expand}</button>
  <button title="Меню" id="menu"><kbd>Q</kbd> МЕНЮ</button></div>
 </div>
 <div id="spin" hidden></div>
 <div id="guide" hidden></div>
 <div id="results"></div>
 <div id="countdown" hidden></div>
 <div id="map" tabindex="0"><svg viewBox="0 0 120 100" id="route"></svg><div id="track"></div></div>
 <div id="dash" tabindex="0">
  <div class="rev">${'<i></i>'.repeat(22)}</div>
  <div class="gauges"><div id="gear">1</div><div class="speed"><b id="speed">0</b><span>КМ/Ч</span></div>
  <div class="rpm"><strong id="rpm">1000</strong><small>ОБ/МИН</small></div>
  <div class="inputs"><div class="steer"><i></i></div><div><i id="brake"></i><span id="brakeVal"></span><i id="gas"></i><span id="gasVal"></span></div></div>
  </div>
  <div id="boost" hidden></div>
 </div>
 <div class="corner"><strong id="model"></strong><small id="config"></small></div>
 <div id="hint">W S　Газ / тормоз　　 A D　Руль　　 C　Камера　　 Q　Меню</div>
 <div id="toast" hidden></div>
 <dialog id="pit"></dialog>`;
}
let toastTimer;
export function toast(text) {
  by('toast').textContent = text;
  by('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (by('toast').hidden = true), 3600);
}
export function position() {
  for (const [id, key] of [
    ['map', 'minimapPosition'],
    ['dash', 'speedometerPosition'],
  ]) {
    enableHudPositioning(by('app'), by(id), by(id + 'Reset'), prefs[key], (value) => {
      prefs[key] = value;
      save();
    });
  }
  adjust();
  document.addEventListener('fullscreenchange', adjust);
}
export function adjust() {
  const scale = (document.fullscreenElement ? prefs.minimapFullscreen : prefs.minimapWindowed) / 100;
  by('map').style.setProperty('--size', scale);
  by('map').style.setProperty('--opacity', 1 - prefs.minimapTransparency / 100);
  by('road').classList.toggle('inside', prefs.cockpit);
  by('audio').style.opacity = prefs.sound ? 1 : 0.45;
}
let project;
const markers = new Map(),
  names = new Map();
export function route() {
  const [x0, x1, z0, z1] = trackBounds;
  const scale = Math.min(105 / (x1 - x0), 88 / (z1 - z0));
  project = ({ x, z }) => [60 + (x - (x0 + x1) / 2) * scale, 50 + (z - (z0 + z1) / 2) * scale];
  const d =
    'M' +
    samples
      .filter((_, i) => !(i % 3))
      .map((v) =>
        project(v)
          .map((n) => n.toFixed(2))
          .join(','),
      )
      .join('L') +
    'Z';
  const [x, z] = project(finish);
  const outline = `<path d="${d}" fill="none" stroke="#111924" stroke-width="4"/><path d="${d}" fill="none" stroke="#f4f6fb" stroke-width="1.85"/><rect x="${x - 2}" y="${z - 1}" width="4" height="2" fill="#d5ff47"/>`;
  by('route').innerHTML = by('routePreview').innerHTML = outline;
  by('courseName').textContent = tracks[trackId].title;
  by('track').textContent = tracks[trackId].mapName;
  by('country').textContent = trackId === 'spa' ? 'БЕЛЬГИЯ　 /　 BE' : 'ГОРНОЕ КОЛЬЦО';
  by('length').textContent = (lapLength / 1000).toFixed(3) + ' км　 •　 1 круг';
  markers.clear();
}
const v3 = new Vector3();
function mark(key, v, local, camera) {
  let dot = markers.get(key);
  if (!dot) {
    dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '2.5');
    dot.setAttribute(
      'fill',
      key === 'me' ? 'white' : key === 'ghost' ? '#777' : v.bot ? '#303030' : '#f54444',
    );
    if (key !== 'ghost') {
      dot.setAttribute('stroke', 'black');
      dot.setAttribute('stroke-width', '.8');
    }
    by('route').append(dot);
    markers.set(key, dot);
  }
  const [x, y] = project(v);
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  if (!v.name) return;
  let name = names.get(key);
  if (!name) {
    name = document.createElement('span');
    by('names').appendChild(name);
    names.set(key, name);
  }
  name.textContent = v.name;
  v3.set(v.x, elevation(v.x, v.z) + v.spec.height + v.airHeight + 0.64, v.z).project(camera);
  name.hidden = v3.z > 1 || v3.z < 0 || Math.hypot(v.x - local.x, v.z - local.z) > 300;
  name.style.left = (v3.x + 1) * 50 + '%';
  name.style.top = (1 - v3.y) * 50 + '%';
}
const set = (key, value) => {
  const el = by(key);
  if (el.textContent !== String(value)) el.textContent = value;
};
export function leaderboard(data) {
  by('results').replaceChildren();
  data.results.forEach((entry, i) => {
    const line = document.createElement('div');
    line.textContent = i + 1 + '　' + entry.name + '　' + clock(entry.lapMs);
    line.title = 'От старта ' + clock(entry.elapsedMs);
    by('results').append(line);
  });
}
function guidance(v) {
  const el = by('guide');
  el.hidden = true;
  if (!prefs.guide || v.speed < 8) return;
  const p = nearest(v.x, v.z).point;
  const speeds = pace(v.spec.power > 800 ? 2 : 1);
  for (let i = 2; i < 100; i += 2) {
    const k = (p.index + i) % samples.length;
    if (speeds[k] < v.speed * 0.91 && speeds[k] < speeds[p.index]) {
      el.textContent = 'ТОРМОЗИ　 /　 ' + Math.round(speeds[k] * 3.6) + ' КМ/Ч';
      el.hidden = i > Math.max(7, v.speed * 0.47);
      return;
    }
  }
}
export function display(v, others, session, camera, input, lap, remaining, splits) {
  for (const map of [markers, names])
    for (const [id, el] of map) {
      if (id !== 'me' && !others.has(id)) {
        el.remove();
        map.delete(id);
      }
    }
  for (const [id, car] of others) mark(id, car, v, camera);
  mark('me', v, v, camera);
  by('route').append(markers.get('me'));
  const data = session.data;
  const best = Math.min(prefs.raceBests[trackId] ?? Infinity, data?.best ?? Infinity);
  set('pb', clock(Number.isFinite(best) ? best : null));
  set('record', clock(data?.record?.elapsedMs));
  set('recordName', data?.record?.name ? 'Сервер · ' + data.record.name : 'Сервер');
  by('lap').hidden = lap === null;
  if (lap !== null) {
    set('timer', clock(lap));
    set('sector', 'S' + (1 + Math.floor((splits?.next ?? 0) / 16)));
    const gap = splits?.delta;
    set('delta', gap == null || !prefs.showGhost ? '' : (gap > 0 ? '+' : '') + (gap / 1000).toFixed(3));
    by('delta').style.color = gap > 0 ? '#ff785f' : '#a3ff75';
  }
  set('connection', session.state + (session.rtt != null ? '　' + session.rtt + ' мс' : ''));
  set('netInfo', by('connection').textContent + '　 /　 ' + (data?.drivers.length || 1) + ' на трассе');
  set('model', v.spec.name);
  set(
    'config',
    v.spec.drive + '　 /　 ' + prefs.tire + '　 /　 ' + (prefs.transmission === 'manual' ? 'MT' : 'AT'),
  );
  set('gear', v.gear === -1 ? 'R' : v.gear);
  set('speed', Math.round(v.speed * 3.6));
  set('rpm', Math.round(v.rpm));
  const ratio = v.rpm / v.redline;
  by('dash').classList.toggle('redline', ratio > 0.9);
  for (const [i, dot] of [...document.querySelectorAll('.rev i')].entries())
    dot.classList.toggle('on', i < ratio * 22);
  for (const k of ['brake', 'gas']) {
    const percent = Math.round(input[k] * 100) + '%';
    by(k).style.setProperty('--val', percent);
    set(k + 'Val', percent);
  }
  document.querySelector('.steer i').style.left = (input.steer + 1) * 50 + '%';
  by('boost').hidden = drivingMode !== 'stunt';
  set('boost', 'BOOST　' + Math.round(v.boost) + '%');
  by('countdown').hidden = remaining == null || remaining < -1050;
  if (!by('countdown').hidden) {
    by('countdown').classList.toggle('go', remaining <= 0);
    set('countdown', remaining > 0 ? Math.ceil(remaining / 1000) : 'СТАРТ');
  }
  guidance(v);
}
