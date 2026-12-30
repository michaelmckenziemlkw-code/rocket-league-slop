import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';
import { MAX_PLAYERS, needed, isEnd, dailySeed } from '../shared/design.js';
import { frame, describe, unpack } from '../shared/wire.js';
import { makeMap } from '../shared/world.js';
import { ellipse, near } from '../shared/math.js';
import { driver } from '../scripts/driver.js';

function setup(n = 1, skill = 1, seed = 85232) {
  const g = new Game();
  for (let i = 0; i < n; ++i) g.add('Кот ' + i, i);
  g.start(seed, skill);
  return g;
}
test('World generation leaves room for the entire party and a choice of routes', () => {
  for (let i = 0; i < 90; i++)
    for (let zone = 0; zone < 5; zone++) {
      const stage = ((zone + 1) >> 1) + 1;
      const m = makeMap(i * 5135, stage, zone);
      assert.ok(m.stars.length >= needed(stage, MAX_PLAYERS, 2) + 2);
      assert.ok(m.stars.some((s) => s.rare));
      assert.equal(m.gifts.filter((s) => s.kind === 1).length, 1);
      for (const s of m.stars) {
        assert.ok(!near(s, m.dock, 300));
        assert.ok(!m.rocks.some((c) => ellipse(s, c, 60) < 1));
      }
      for (const c of m.rocks) assert.ok(c.x > c.rx + 50 && c.y > c.ry + 50);
    }
  assert.equal(dailySeed(123456), dailySeed(32104567));
  assert.notEqual(dailySeed(123456), dailySeed(86400000));
});
test('Wire representation round-trips the effects, location and cooldowns', () => {
  const g = setup(3),
    p = g.players[1];
  p.u = { x: 1, y: 0.3, a: 3 };
  g.step();
  const meta = describe(g, 'ABCDE'),
    snap = unpack(frame(g, 50), meta, makeMap(g.seed, g.stage, g.zone));
  assert.ok(near(snap.players[1], p, 0.08));
  assert.equal(snap.players[1].id, p.id);
  assert.equal(snap.foes.length, g.foes.length);
  assert.ok(Math.abs(snap.players[1].boost - p.boost) < 0.01);
});
test('Crew vote excludes disconnected people and offers cannot be forged', () => {
  const g = setup(3);
  g.complete();
  const [a, b, c] = g.players;
  g.select(a, 400, 1);
  assert.equal(a.pick, -1);
  g.select(a, a.choices[1], 1);
  g.select(b, b.choices[0], 1);
  g.select(c, c.choices[2], 0);
  g.disconnect(c);
  const bit = 1 << a.pick;
  for (let i = 0; i < 160; i++) g.step();
  assert.equal(g.zone, 2);
  assert.equal(a.mods, bit);
  assert.equal(g.quota, needed(2, 2, 1));
});
test('Pause, timeout, result, rematch and a subsequent clean lobby', () => {
  const g = setup();
  g.paused = true;
  g.step();
  assert.equal(g.k, 0);
  const b = g.add('Второй', 4);
  assert.equal(g.paused, false);
  g.remaining = 0.01;
  g.step();
  assert.equal(g.phase, 'loss');
  g.start(331);
  assert.equal(g.phase, 'dive');
  assert.equal(g.stage, 1);
  assert.equal(g.lit, 0);
  assert.equal(b.hull, 3);
  assert.equal(b.down, 0);
  assert.equal(g.score, 0);
  g.lobby();
  assert.equal(g.phase, 'lobby');
  assert.equal(g.players.length, 2);
});
test('Disconnect releases all cargo, transfers command and expiration reduces the quota', () => {
  const g = setup(3),
    [p, q] = g.players;
  p.count = 2;
  g.stars[2].owner = g.stars[3].owner = p.id;
  const goal = g.quota;
  g.disconnect(p);
  assert.equal(g.host, q.id);
  assert.equal(p.count, 0);
  assert.ok(g.stars.every((s) => !s.owner));
  assert.equal(g.quota, goal);
  g.remove(p);
  assert.ok(g.quota < goal);
  assert.equal(g.players.length, 2);
});
test('A failed rescue and a timely rescue have different costs', () => {
  const g = setup(2),
    [p, q] = g.players;
  p.hull = 1;
  g.hit(p, { x: p.x - 100, y: p.y });
  assert.ok(p.down > 0);
  q.u.a = 1;
  g.step();
  assert.equal(p.hull, 3);
  assert.equal(q.saves, 1);
  p.hull = 1;
  g.hit(p, q);
  p.down = 0.01;
  const left = g.remaining;
  g.step();
  assert.ok(g.remaining < left - 5);
});
for (const n of [1, 2, 3, 4])
  test('Complete a full session with ' + n + ' independent input drivers', () => {
    const g = setup(n, 1, n * 654376);
    let i = 0;
    for (; !isEnd(g.phase) && i < 60 * 540; ++i) {
      if (g.phase === 'camp') for (const p of g.players) g.select(p, p.choices[0], n % 2);
      else if (i % 6 === 0) {
        for (const p of g.players) p.u = driver(g, p, { greed: 590 });
        for (const p of g.players) {
          assert.ok(Number.isFinite(p.x + p.y));
          assert.equal(p.count, g.stars.filter((s) => s.owner === p.id).length);
        }
        g.events.length = 0;
      }
      g.step();
    }
    assert.equal(g.phase, 'win');
    assert.equal(g.results.length, 3);
    assert.ok(g.score > 1500);
    assert.ok(g.total >= g.results.reduce((x, r) => x + r.goal, 0));
  });
test('A short drop keeps cargo, a long one releases it to the crew', () => {
  const g = setup(2),
    [p] = g.players;
  p.count = 1;
  g.stars[2].owner = p.id;
  g.disconnect(p, true);
  for (let i = 0; i < 320; i++) g.step();
  g.returnPlayer(p);
  assert.equal(p.count, 1);
  assert.equal(g.stars[2].owner, p.id);
  g.disconnect(p, true);
  for (let i = 0; i < 610; i++) g.step();
  assert.equal(p.count, 0);
  assert.equal(g.stars[2].owner, 0);
});
