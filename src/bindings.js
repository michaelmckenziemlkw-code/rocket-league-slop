import { drivingMode } from './arcade.js';

export const actions = {
  gas: 'Газ', brake: 'Тормоз / задний ход', left: 'Руль влево', right: 'Руль вправо',
  slide: 'Ручник / powerslide', down: 'Передача вниз', up: 'Передача вверх',
  camera: 'Смена камеры', fullscreen: 'Полноэкранный режим', reset: 'Перезапуск', pause: 'Пауза',
  lookLeft: 'Взгляд влево', lookRight: 'Взгляд вправо', lookUp: 'Взгляд вверх', lookDown: 'Взгляд вниз', recenter: 'Взгляд вперёд',
  jump: 'Прыжок / флип', boost: 'Ускорение', pitchUp: 'Нос вверх / флип назад', pitchDown: 'Нос вниз / флип вперёд',
  rollLeft: 'Крен влево', rollRight: 'Крен вправо', freeRoll: 'Свободный air roll',
};
const common = {
  gas: [['KeyW', 'ArrowUp'], 'rt'], brake: [['KeyS', 'ArrowDown'], 'lt'],
  left: [['KeyA', 'ArrowLeft'], 'lx-'], right: [['KeyD', 'ArrowRight'], 'lx+'],
  slide: [['Space'], 'a'], down: [['KeyV'], 'lb'], up: [['KeyE'], 'rb'],
  camera: [['KeyC'], 'x'], fullscreen: [['KeyF'], null], reset: [['KeyR'], 'y'], pause: [['KeyQ'], 'start'],
  lookLeft: [[], 'rx-'], lookRight: [[], 'rx+'], lookUp: [[], 'ry-'], lookDown: [[], 'ry+'], recenter: [[], 'rs'],
};
const stunt = {
  ...common, slide: [['Space'], 'lb'], down: [['KeyV'], null], up: [['KeyE'], null],
  jump: [['KeyJ'], 'a'], boost: [['KeyK'], 'rb'],
  pitchUp: [['KeyS'], 'ly+'], pitchDown: [['KeyW'], 'ly-'],
  rollLeft: [['KeyZ'], 'left'], rollRight: [['KeyX'], 'right'], freeRoll: [['KeyL'], 'lb'],
};
const labels = { lx: 'Левый стик ↔', ly: 'Левый стик ↕', rx: 'Правый стик ↔', ry: 'Правый стик ↕',
  rs: 'Нажатие правого стика', ls: 'Нажатие левого стика', start: 'Menu', back: 'View',
  left: 'D-pad ←', right: 'D-pad →', up: 'D-pad ↑', down: 'D-pad ↓' };
const storageKey = 'apex-next-bindings';

export const steeringDefaults = { curve: .60, deadZone: .16 };
const steeringLimits = { curve: 1, deadZone: .35 };

export function steeringCurve(value, curve = steeringDefaults.curve) {
  return (1 - curve) * value + curve * value ** 3;
}

export class Bindings {
  constructor() {
    this.custom = {};
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem('apex-keys-v1'));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) this.custom = saved;
    } catch { /* Session only */ }
    const { steering, race, stunt } = this.custom;
    for (const mode of [race, stunt]) {
      if (mode?.pause?.key?.[0] === 'Escape' && mode.pause.key.length === 1) delete mode.pause.key;
      if (!mode?.pause?.key && mode?.down?.key?.[0] === 'KeyQ' && mode.down.key.length === 1) delete mode.down.key;
    }
    this.custom.steering = { ...steeringDefaults };
    for (const [key, limit] of Object.entries(steeringLimits)) {
      const saved = [steering?.[key], race?.steering?.[key], stunt?.steering?.[key]].find(Number.isFinite);
      if (saved !== undefined) this.custom.steering[key] = Math.min(limit, Math.max(0, saved));
    }
  }

  get steering() {
    return { ...this.custom.steering };
  }

  adjustSteering(key, step) {
    const value = this.custom.steering[key] + step;
    this.custom.steering[key] = Math.min(steeringLimits[key], Math.max(0, Math.round(value * 100) / 100));
    this.save();
  }

  get defaults() { return drivingMode === 'stunt' ? stunt : common; }

  get(action, device) {
    const fallback = this.defaults[action]?.[device === 'key' ? 0 : 1];
    return this.custom[drivingMode]?.[action]?.[device] ?? fallback;
  }

  label(action, device) {
    const value = this.get(action, device);
    if (device === 'key') return value?.map(code => code.replace(/^Key|^Digit/, '')).join(' / ') || '—';
    if (!value) return '—';
    if (/^[lr][xy][+-]$/.test(value)) return labels[value.slice(0, 2)] + ' ' + value.at(-1);
    return labels[value] ?? value.toUpperCase();
  }

  uses(action, code) { return this.get(action, 'key')?.includes(code) ?? false; }
  keyActive(action, keys) { return this.get(action, 'key')?.some(code => keys.has(code)) ?? false; }
  padValue(action, pad) { return pad.values[this.get(action, 'pad')] ?? 0; }
  padPressed(action, pad) { return pad.pressed(this.get(action, 'pad')); }

  set(action, device, value) {
    this.custom[drivingMode] ??= {};
    this.custom[drivingMode][action] ??= {};
    this.custom[drivingMode][action][device] = device === 'key' ? [value] : value;
    this.save();
  }

  reset() {
    delete this.custom[drivingMode];
    this.save();
  }

  save() {
    try { localStorage.setItem(storageKey, JSON.stringify(this.custom)); } catch { /* Session only */ }
  }
}
