import { Splits } from './splits.js';
import '@fontsource-variable/golos-text';
import '@fontsource-variable/roboto-mono';
import '@fontsource/teko/latin-600.css';
import './style.css';
import { Vehicle, cars, compounds, stepTime, clamp } from './physics.js';
import { trackId, selectTrack, nearest } from './course.js';
import { gridSpawn, interpolate } from './network-state.js';
import { createView } from './scene.js';
import { drivingMode, selectMode } from './arcade.js';
import { GhostLap, sampleGhost } from './ghost-lap.js';
import { saveBestGhost, loadGhost } from './ghost-storage.js';
import { prefs, save } from './preferences.js';
import { Session } from './session.js';
import { GamepadInput } from './gamepad.js';
import { Bindings, steeringCurve } from './bindings.js';
import { SpinDetector } from './spin-detector.js';
import { Sound } from './audio.js';
import { by, menu } from './menu.js';
import { layout, route, display, position, adjust, toast, leaderboard } from './hud.js';

layout();
const session = new Session(prefs, onLobby);
selectTrack(session.online ? 'spa' : prefs.offlineTrack);
if (!session.online) selectMode(prefs.offlineMode);
const view = createView(by('road'), prefs);
const sound = new Sound(prefs),
  gamepad = new GamepadInput(),
  bindings = new Bindings(),
  spin = new SpinDetector();
const ui = menu({ session, bindings, act });
position();
route();
let splits,
  v,
  slot = 0,
  recording,
  ghost,
  ghostCar,
  lastCount,
  spinUntil = 0;
let keys = new Set(),
  look = { x: 0, y: 0 };
const ghostKey = () => trackId + ':' + drivingMode;
function setGhost(lap) {
  splits = new Splits(lap);
  ghost = lap;
  ghostCar = lap
    ? new Vehicle(cars.find((c) => c.name === lap.car) ?? cars[0], compounds[0], gridSpawn(0))
    : null;
  by('ghostStatus').textContent = lap
    ? 'Записан лучший круг　•　' + lap.car
    : 'Сохранится после первого заезда';
}
async function load() {
  const key = ghostKey();
  setGhost(null);
  try {
    const data = await loadGhost(key);
    if (key === ghostKey()) setGhost(data);
  } catch {
    toast('Хранилище призраков недоступно');
  }
}
function spawn(p = gridSpawn(slot)) {
  v = new Vehicle(cars[prefs.index], compounds.find((c) => c.name === prefs.tire) ?? compounds[1], p, prefs);
  spin.reset();
  recording = null;
  look = { x: 0, y: 0 };
  view.reset(v.heading);
}
function onLobby(data, changed) {
  const me = data.drivers.find((d) => d.id === session.id);
  if (!me) return;
  slot = me.slot;
  const result = data.results.find((r) => r.id === session.id);
  if (result && !recording && result.lapMs < (prefs.raceBests[data.track] ?? Infinity)) {
    prefs.raceBests[data.track] = result.lapMs;
    save();
  }
  if (changed) {
    selectTrack(data.track);
    selectMode(data.mode);
    if (!session.online) {
      prefs.offlineTrack = data.track;
      prefs.offlineMode = data.mode;
      save();
    }
    route();
    spawn();
    load();
    if (me.racing) {
      recording = new GhostLap(v, {
        car: v.spec.name,
        tire: prefs.tire,
        front: prefs.front,
        rear: prefs.rear,
      });
      lastCount = null;
      by('pit').close();
    }
  }
  ui.lobby(data);
  leaderboard(data);
}
function captureLap(ms) {
  const candidate = recording.step(v, ms);
  splits?.observe(v, recording.playbackMs);
  if (!candidate) return;
  recording = null;
  const key = ghostKey();
  if (candidate.elapsedMs < (prefs.raceBests[trackId] ?? Infinity)) {
    prefs.raceBests[trackId] = candidate.elapsedMs;
    save();
    toast('Новый личный рекорд');
  } else toast('Финиш　•　Результат записан');
  saveBestGhost(key, candidate)
    .then((lap) => {
      if (ghostKey() === key) setGhost(lap);
    })
    .catch(() => toast('Не удалось сохранить призрак'));
}
function fullscreen() {
  const action = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
  action?.catch(() => toast('Браузер заблокировал полноэкранный режим'));
}
function act(name) {
  if (name === 'pause') ui.toggleMenu();
  if (name === 'screen' || name === 'fullscreen') fullscreen();
  if (name === 'sound' || name === 'cockpit') {
    look = { x: 0, y: 0 };
    sound.unlock();
  }
  if (name === 'quality') view.size();
  if (name === 'paint') session.identify();
  if (name === 'diagnostics' && !prefs.diagnostics) session.logs.length = 0;
  if (name === 'race' || name === 'reset') {
    if (!session.send({ type: 'race' })) toast('Нет связи с сервером');
  }
  if (name === 'index' || name === 'tire' || name === 'recover') {
    session.send({ type: 'retire' });
    if (name === 'recover') spawn(nearest(v.x, v.z).point);
    else {
      spawn();
      session.identify();
    }
  }
  if (name === 'up' || name === 'down') v.shift(name === 'up' ? 1 : -1);
  if (name === 'camera' || name === 'audio') {
    const k = name === 'camera' ? 'cockpit' : 'sound';
    prefs[k] = !prefs[k];
    save();
    act(k);
  }
  if (name === 'recenter') look = { x: 0, y: 0 };
  adjust();
}
by('start').onclick = () => act('race');
by('menu').onclick = () => act('pause');
by('camera').onclick = () => act('camera');
by('audio').onclick = () => act('audio');
by('full').onclick = fullscreen;
const commands = ['pause', 'fullscreen', 'camera', 'reset', 'up', 'down', 'recenter'];
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (ui.opened && ui.capture('key', e.code)) {
    e.preventDefault();
    return;
  }
  if (e.target.matches('input[type=text]')) {
    if (e.key === 'Enter') e.target.blur();
    return;
  }
  const cmd = commands.find((c) => bindings.uses(c, e.code));
  if (cmd && (!ui.opened || cmd === 'pause' || cmd === 'fullscreen')) {
    e.preventDefault();
    if (!e.repeat) act(cmd);
  } else if (!ui.opened) {
    if (e.code === 'Escape' && !document.fullscreenElement) ui.toggleMenu();
    keys.add(e.code);
    if (Object.keys(bindings.defaults).some((k) => bindings.uses(k, e.code))) e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  keys.clear();
  sound.update(v, new Map(), ui.opened);
});
let idle;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 2200);
}
wake();
window.addEventListener('pointermove', (e) => {
  wake();
  if (e.buttons === 1 && e.target === by('road') && !ui.opened) {
    look.x += e.movementX * 0.006 * prefs.lookSpeed;
    look.y = clamp(look.y + e.movementY * 0.004, -0.35, 0.65);
  }
});
window.addEventListener('pointerup', () => {
  look = { x: 0, y: 0 };
});
function controls(now, dt) {
  const pad = gamepad.poll(now, prefs.deadZone / 100);
  if (ui.opened) ui.padInput(pad);
  else
    for (const cmd of commands)
      if (bindings.padPressed(cmd, pad)) {
        act(cmd);
        break;
      }
  const value = (k) =>
    ui.opened ? 0 : Math.max(Number(bindings.keyActive(k, keys)), bindings.padValue(k, pad));
  const raw = value('right') - value('left');
  const keyboard = ['right', 'left'].some((k) => bindings.keyActive(k, keys));
  if (keyboard) keyboardTurn += clamp(raw - keyboardTurn, -dt * 3.1, dt * 3.1);
  else keyboardTurn = 0;
  const turn = keyboard ? keyboardTurn : raw;
  const dx = value('lookRight') - value('lookLeft'),
    dy = value('lookDown') - value('lookUp');
  if (dx || dy) {
    look.x += dx * dt * 3 * prefs.lookSpeed;
    look.y = clamp(look.y + dy * dt * 2 * prefs.lookSpeed, -0.35, 0.65);
  }
  const u = {
    gas: value('gas'),
    brake: steeringCurve(value('brake'), prefs.brakeCurve / 100),
    steer: steeringCurve(turn, prefs.curve / 100),
    slide: value('slide'),
    pitch: value('pitchDown') - value('pitchUp'),
    roll: value('rollRight') - value('rollLeft'),
    jump: value('jump'),
    boost: value('boost'),
    freeRoll: value('freeRoll'),
  };
  if (u.gas || turn || u.brake) by('hint').hidden = true;
  return u;
}
spawn();
session.connect();
let previous = performance.now(),
  bank = 0,
  nextHud = 0;
let keyboardTurn = 0;
let old;
function renderPose() {
  if (!old || old.vehicle !== v) return v;
  const alpha = bank / stepTime;
  const out = Object.create(v);
  for (const k of ['x', 'z', 'heading', 'airHeight', 'airPitch', 'airRoll']) {
    out[k] = interpolate(old[k], v[k], alpha, k === 'heading' || k === 'airPitch' || k === 'airRoll');
  }
  return out;
}
function frame(now) {
  const elapsed = Math.max(0, (now - previous) / 1000),
    dt = Math.min(0.12, elapsed);
  previous = now;
  const input = controls(now, dt);
  const remaining =
    session.data?.start != null && session.data.drivers.find((d) => d.id === session.id)?.racing
      ? session.data.start - session.skew - now
      : null;
  if (remaining !== null && remaining >= -500) {
    const count = Math.ceil(remaining / 1000);
    if (lastCount !== count) sound.hit(count > 0 ? 680 : 1260, 0.26, count > 0 ? 0.15 : 0.52);
    lastCount = count;
  }
  const freeze = remaining > 0 || (!session.online && ui.opened);
  bank = freeze ? 0 : bank + dt;
  while (bank >= stepTime) {
    old = {
      vehicle: v,
      x: v.x,
      z: v.z,
      heading: v.heading,
      airHeight: v.airHeight,
      airPitch: v.airPitch,
      airRoll: v.airRoll,
    };
    v.step(input);
    if (spin.step(v, stepTime)) spinUntil = now + 2400;
    if (recording) captureLap(stepTime * 1000 * Math.max(1, elapsed / 0.12));
    bank -= stepTime;
  }
  by('spin').hidden = now > spinUntil;
  const others = session.tick(v, freeze ? 0 : dt, now);
  const lap = recording?.playbackMs ?? null;
  if (prefs.showGhost && ghost && lap !== null && sampleGhost(ghost, lap, ghostCar))
    others.set('ghost', ghostCar);
  sound.update(v, others, ui.opened);
  view.draw(renderPose(), others, dt, look, ui.garage ? by('showroom') : null);
  if (now >= nextHud) {
    display(v, others, session, view.camera, input, lap, remaining, splits);
    nextHud = now + 30;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
