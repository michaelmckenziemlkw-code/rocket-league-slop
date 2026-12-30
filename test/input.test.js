import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../client/input.js';
import { SONAR, DASH } from '../shared/motion.js';
import { Stream } from '../client/sync.js';
import { Game } from '../server/game.js';
import { describe, frame } from '../shared/wire.js';

function setup() {
  const input = Object.create(Input.prototype);
  Object.assign(input, {
    keys: new Set(),
    presses: 0,
    gamepad: () => null,
    padActive: false,
    app: { active: true },
    showStick() {},
  });
  const down = (code) => input.down({ code, target: { matches: () => false }, preventDefault() {} });
  return { input, down };
}

test('Direction pressed and released between frames survives exactly one frame, including a dash', () => {
  const { input, down } = setup();
  down('KeyA');
  down('ShiftLeft');
  input.keys.clear();
  assert.deepEqual(input.sample(performance.now()), { x: -1, y: 0, a: DASH });
  assert.deepEqual(input.sample(performance.now()), { x: 0, y: 0, a: 0 });
  down('ArrowDown');
  input.keys.clear();
  input.clear();
  assert.deepEqual(input.sample(performance.now()), { x: 0, y: 0, a: 0 });
});

test('Holding action waits for recharge. A release or blur cancels repetition', () => {
  const { input, down } = setup();
  const now = performance.now();
  const get = (dt, pulse = 0) => input.sample(now + dt, null, { pulse }).a;
  down('Space');
  assert.equal(get(0), SONAR);
  assert.equal(get(80), 0);
  assert.equal(get(2450, 0.067), 0);
  assert.equal(get(2590), SONAR);
  input.keys.clear();
  assert.equal(get(5400), 0);
  input.pressPointer = 7;
  assert.equal(get(6100), SONAR);
  input.end({ pointerId: 7 });
  assert.equal(get(10000), 0);
  input.pressPointer = 8;
  input.clear();
  assert.equal(get(13000), 0);
});
test('A fast input can cross the networking boundary between two consecutive frames at 165 Hz', () => {
  const g = new Game(),
    p = g.add('QA', 1);
  g.start(8576);
  const meta = describe(g, 'ABCDE'),
    stream = new Stream();
  const log = [],
    send = (m) => !!log.push(m);
  stream.reset(meta, p.id);
  stream.push(frame(g, 1000), meta, 1000);
  [0, 1, 0].forEach((x, i) => stream.sample(meta, { x, y: 0, a: 0 }, 1 / 165, 1000 + (1000 * i) / 165, send));
  assert.deepEqual(
    log.map((m) => m[2]),
    [0, 1, 0],
  );
});
