import { test } from 'node:test';
import assert from 'node:assert/strict';
import { random, ellipse } from '../shared/math.js';
import { createBody, steer, STEP, IDLE, DASH } from '../shared/motion.js';
import { pulse, follow, unlink } from '../shared/links.js';
function fixture() {
  const map = {
    width: 1100,
    height: 700,
    dock: { x: 550, y: 122 },
    rocks: [
      { x: 405, y: 322, rx: 124, ry: 68 },
      { x: 839, y: 468, rx: 84, ry: 108 },
    ],
    flows: [],
  };
  const players = [1, 2].map((id, i) => ({
    ...createBody(550 + 200 * i, 122),
    id,
    saved: 0,
    hull: 2,
    best: 0,
    online: true,
    echo: -5,
    duets: 0,
    saves: 0,
  }));
  const stars = [
    [560, 420],
    [300, 535],
    [650, 570],
  ].map(([x, y]) => ({ x, y, vx: 0, vy: 0, owner: 0 }));
  return {
    map,
    players,
    stars,
    foes: [],
    score: 0,
    lit: 0,
    events: [],
    time: 0,
    emit(type) {
      this.events.push(type);
    },
  };
}
test('Two synchronized pulses link two lights, repair both pilots and score one delivery', () => {
  const w = fixture(),
    [p, q] = w.players;
  p.x = 550;
  p.y = 498;
  q.y = 370;
  q.echo = -0.8;
  pulse(w, p);
  pulse(w, p);
  assert.equal(p.hull, 3);
  assert.equal(q.hull, 3);
  assert.deepEqual(w.events, ['duet', 'hook', 'hook']);
  for (let i = 0; i < 100 && !w.lit; i++) {
    steer(p, { x: 0, y: -1, a: i === 2 ? DASH : 0 }, w.map);
    follow(w, p);
  }
  assert.equal(w.lit, 2);
  assert.equal(w.score, 270);
  follow(w, p);
  assert.equal(w.lit, 2);
});
test('A shelf blocks fishing and thrust but permits sliding', () => {
  const w = fixture(),
    [p] = w.players,
    s = w.stars[1];
  p.x = 375;
  p.y = 245;
  s.x = 375;
  s.y = 409;
  pulse(w, p);
  assert.equal(s.owner, 0);
  for (let i = 0; i < 25; i++) {
    steer(p, { x: -0.2, y: 0.8, a: i === 0 ? DASH : 0 }, w.map);
    assert.ok(ellipse(p, w.map.rocks[0], 24) >= 0.999);
  }
  assert.ok(p.x < 350);
});
test('Dropped lights stay recoverable and inactive players can be rescued', () => {
  const w = fixture(),
    [p, q] = w.players;
  p.y = 350;
  q.down = 4;
  q.y = 380;
  pulse(w, p);
  assert.equal(p.count, 1);
  assert.equal(q.down, 0);
  assert.equal(p.saves, 1);
  unlink(w, p, true);
  assert.equal(p.count, 0);
  for (let t = 0; t < 3; t += STEP) steer(p, IDLE, w.map);
  pulse(w, p);
  assert.equal(p.count, 1);
});
test('Identical input and map replay without drift', () => {
  const w = fixture(),
    r = random(224),
    p = createBody(231, 71),
    q = { ...p };
  for (let i = 0; i < 16000; i++) {
    const u = { x: r(-1, 1), y: r(-1, 1), a: r() < 0.03 ? 2 : 0 };
    steer(p, u, w.map);
    steer(q, u, w.map);
    assert.ok(Number.isFinite(p.x + p.y + p.tilt));
  }
  assert.deepEqual(p, q);
});
