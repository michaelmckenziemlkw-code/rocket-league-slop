import test from 'node:test';
import assert from 'node:assert/strict';
import { getSettings, journal, register, wakes, saveSettings } from '../client/storage.js';
import { Rooms } from '../server/rooms.js';
import { Game } from '../server/game.js';
import { PROTOCOL, WAKE_COUNT } from '../shared/design.js';
import { describe, frame, unpack } from '../shared/wire.js';
import { WakePath } from '../client/render/wake.js';

function localProfile() {
  const local = new Map(),
    session = new Map();
  const memory = (map) => ({ setItem: (k, v) => map.set(k, v), getItem: (k) => map.get(k) });
  Object.assign(globalThis, {
    localStorage: memory(local),
    sessionStorage: memory(session),
    matchMedia: () => ({ matches: false }),
  });
  return local;
}
test('Unlock once per finish, restore only an earned selection, exclude late viewers', () => {
  const storage = localProfile();
  const g = new Game();
  const p = g.add('А', 2);
  assert.equal(wakes.length, WAKE_COUNT);
  g.start(47);
  g.step();
  g.end(false);
  p.best = 3;
  p.saved = 3;
  const spectator = g.add('Б', 3);
  assert.equal(register(describe(g, 'TEST'), spectator.id), null);
  assert.deepEqual(register(describe(g, 'TEST'), p.id).unlocked, [1]);
  register(describe(g, 'TEST'), p.id);
  assert.equal(journal().sessions, 1);
  assert.equal(journal().saved, 3);
  saveSettings({ wake: 2 });
  assert.equal(getSettings().wake, 0);
  saveSettings({ wake: 1 });
  assert.equal(getSettings().wake, 1);
  g.start(427, 2);
  g.step();
  p.relics = 15;
  p.duets = 5;
  g.lap = 2;
  g.end(true);
  assert.deepEqual(register(describe(g, 'TEST'), p.id).unlocked, [2, 3, 4, 5]);
  assert.equal(journal().high2, g.score);
  assert.equal(journal().high1, 0);
  assert.equal(journal().sessions, 2);
  storage.set('glow:v1:prefs', '{');
  assert.equal(getSettings().wake, 0);
  storage.set('glow:v1:book', '{');
  assert.equal(journal().saved, 0);
});
test('Appearance updates affect only the submitted field, never the active game', () => {
  const r = new Rooms();
  const c = r.attach({ send() {}, close() {} }, 0);
  r.accept(c, { t: 'join', name: 'А', v: PROTOCOL, code: '', paint: 4, wake: 67 }, 0);
  const {
    p,
    room: { g },
  } = c;
  assert.equal(p.wake, 0);
  const profile = (data) => r.accept(c, { t: 'profile', r: g.rev, ...data });
  profile({ name: '<Друг!>' });
  profile({ wake: 5 });
  profile({ wake: '0' });
  assert.equal(p.wake, 5);
  assert.equal(p.name, 'Друг');
  assert.equal(p.paint, 4);
  g.start(173);
  profile({ paint: 3, wake: 0 });
  assert.equal(p.wake, 5);
  assert.equal(p.paint, 4);
  const b = unpack(frame(g, 125), describe(g, 'CODE'), g.map).players[0];
  assert.equal(b.wake, 5);
  assert.equal(b.name, 'Друг');
  r.close();
});
test('Wake samples stay bounded at high frame rates and a warp clears the path', () => {
  const path = new WakePath();
  for (let i = 0; i < 165 * 120; i++) {
    path.add({ x: i * 3, y: i * 2 }, i / 165);
    assert.ok(path.points.length <= 35);
  }
  path.add({ x: 10, y: 15 }, 120);
  assert.equal(path.points.length, 1);
  for (let i = 0; i < 250; i++) path.add({ x: 10, y: 15 }, 120 + i / 165);
  assert.ok(path.points.length < 2);
});
