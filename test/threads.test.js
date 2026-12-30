import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';
import { spin, stepThreads } from '../server/threads.js';
import { SONAR, STEP } from '../shared/motion.js';
import { needed } from '../shared/design.js';
import { describe, frame, unpack } from '../shared/wire.js';
import { unlink } from '../shared/links.js';

function sample(n = 2) {
  const g = new Game();
  for (let i = 0; i < n; i++) g.add('P' + i, i);
  g.start(118499);
  g.foes = [];
  g.gifts = [];
  g.shell = null;
  g.map.rocks = [];
  g.map.flows = [];
  for (const s of g.stars) Object.assign(s, { x: 2310, y: 1500, rare: false });
  for (const [i, p] of g.players.entries()) Object.assign(p, { x: 800 + i * 252, y: 820 });
  return g;
}
function advance(g, dt) {
  for (let i = 0; i < Math.round(dt / STEP); i++) g.step();
}
test('Duet spins a temporary net, catches once while recharging and pays on delivery', () => {
  const g = sample(),
    [p, q] = g.players,
    [s, r] = g.stars;
  for (const m of g.players) m.u.a = SONAR;
  advance(g, 0.2);
  assert.equal(g.threads.length, 1);
  const state = unpack(frame(g, 200), describe(g, 'ROOM'), g.map);
  assert.deepEqual(state.threads, [{ a: q.id, b: p.id, time: 5.07, blocked: false }]);
  assert.ok(p.pulse && q.pulse);
  for (const obj of [s, r]) Object.assign(obj, { x: 909, y: 853 });
  g.step();
  assert.equal(s.owner, p.id);
  assert.equal(s.woven, true);
  assert.equal(r.owner, 0);
  assert.equal(g.threads.length, 0);
  assert.ok(p.weaves === 1 && q.weaves === 1);
  assert.equal(g.score, 0);
  const after = unpack(frame(g, 220), describe(g, 'ROOM'), g.map);
  assert.equal(after.stars[0].woven, true);
  assert.equal(after.stars[0].passed, false);
  Object.assign(p, g.map.dock);
  g.step();
  assert.equal(g.score, 220);
  assert.equal(p.count, 0);
  assert.equal(g.events.filter((e) => e[0] === 'weave').length, 1);
});
test('Rock, overextension, disconnection and switching partners affect only the matching line', () => {
  const g = sample(4),
    [a, b, c, d] = g.players;
  spin(g, a, b);
  spin(g, c, d);
  advance(g, 0.24);
  assert.equal(g.threads.length, 2);
  g.map.rocks = [{ x: 928, y: 820, rx: 54, ry: 81 }];
  Object.assign(g.stars[0], { x: 925, y: 820 });
  stepThreads(g);
  assert.equal(g.threads[0].blocked, true);
  assert.equal(g.threads[1].blocked, false);
  assert.equal(g.stars[0].owner, 0);
  b.x = 60;
  stepThreads(g);
  assert.equal(g.threads.length, 1);
  spin(g, a, c);
  assert.equal(g.threads.length, 1);
  g.disconnect(c);
  assert.equal(g.threads.length, 0);
  spin(g, a, d);
  g.time += 6;
  stepThreads(g);
  assert.equal(g.threads.length, 0);
});
test('Full pilot passes the catch to the other end. A dropped catch cannot be farmed', () => {
  const g = sample(),
    [a, b] = g.players;
  a.count = 3;
  for (let i = 1; i <= 3; i++) Object.assign(g.stars[i], { owner: a.id, order: i - 1 });
  spin(g, a, b);
  Object.assign(g.stars[0], { x: a.x + 85, y: b.y });
  advance(g, 0.25);
  assert.equal(g.stars[0].owner, b.id);
  unlink(g, b);
  spin(g, a, b);
  Object.assign(g.stars[0], { x: a.x + 85, y: b.y });
  advance(g, 0.25);
  assert.equal(g.stars[0].owner, 0);
  assert.equal(b.weaves, 1);
});
test('Crew already carrying its last stars gets one overtime, without time bonus', () => {
  const g = sample();
  const [a, b] = g.players;
  g.lit = g.quota - 2;
  for (const [i, p] of g.players.entries()) {
    p.count = 1;
    g.stars[i].owner = p.id;
  }
  g.remaining = 0.005;
  g.step();
  assert.ok(g.overtime);
  assert.equal(g.remaining, 8);
  assert.ok(unpack(frame(g, 20), describe(g, 'TEST'), g.map).overtime);
  Object.assign(a, g.map.dock);
  g.step();
  assert.equal(g.lit, g.quota - 1);
  Object.assign(b, g.map.dock);
  g.step();
  advance(g, 2);
  assert.equal(g.phase, 'camp');
  assert.equal(g.results[0].bonus, 0);
  assert.equal(g.overtime, false);
});
test('The final chance cannot repeat or use a missing player’s cargo', () => {
  for (const offline of [false, true]) {
    const g = sample(),
      [p] = g.players;
    g.lit = g.quota - 1;
    p.count = 1;
    g.stars[0].owner = p.id;
    if (offline) g.disconnect(p, true);
    g.remaining = 0.001;
    g.step();
    assert.equal(g.overtime, !offline);
    if (!offline) advance(g, 8.1);
    assert.equal(g.phase, 'loss');
    assert.equal(g.overtime, false);
  }
});
test('Targets survive a short rejoin and decrease for long absence without increasing again mid-stage', () => {
  const g = sample(3);
  const [a, b, c] = g.players;
  const full = g.quota;
  g.disconnect(b, true);
  advance(g, 12);
  g.returnPlayer(b);
  assert.equal(g.quota, full);
  g.disconnect(a, true);
  advance(g, 16.75);
  assert.equal(g.quota, needed(1, 2, 1));
  g.returnPlayer(a);
  assert.equal(g.quota, needed(1, 2, 1));
  assert.equal(g.players.length, 3);
  assert.equal(g.host, b.id);
  assert.equal(c.online, true);
});
test('Storm time is chosen at entry, unchanged by later join or departure', () => {
  for (const [size, second, third] of [
    [1, 69, 85],
    [2, 65, 79],
    [3, 61, 72],
    [4, 61, 72],
  ]) {
    const g = sample(size);
    g.skill = 2;
    for (const [stage, zone, expected] of [
      [1, 0, 46],
      [2, 1, second],
      [3, 4, third],
    ]) {
      g.load(stage, zone);
      assert.equal(g.remaining, expected);
      if (size > 1) {
        const p = g.players.at(-1);
        g.disconnect(p, true);
        assert.equal(g.remaining, expected);
        g.returnPlayer(p);
      } else {
        const p = g.add('Join', 4);
        assert.equal(g.remaining, expected);
        g.remove(p);
      }
      assert.equal(g.remaining, expected);
    }
  }
});
