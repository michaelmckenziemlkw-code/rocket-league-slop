import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';
import { strike } from '../server/relics.js';
import { makeMap } from '../shared/world.js';
import { capacityOf, DASH, steer, IDLE, lifeOf, STEP } from '../shared/motion.js';
import { describe, frame, unpack } from '../shared/wire.js';
import { dist2, ellipse, near } from '../shared/math.js';
import { Rooms, CLIENT_LIMIT } from '../server/rooms.js';
import { PROTOCOL } from '../shared/design.js';

function setup(zone) {
  const g = new Game(),
    p = g.add('QA', 0),
    q = g.add('QA 2', 1);
  g.start(917634, 1);
  g.load(zone > 2 ? 3 : 2, zone);
  g.foes = [];
  const [a, b] = g.map.relics;
  Object.assign(p, a);
  return { g, p, q, a, b };
}
const give = (g, p, n) => {
  const chosen = g.stars.filter((a) => !a.owner).slice(0, n);
  chosen.forEach((s, i) => Object.assign(s, { owner: p.id, x: p.x, y: p.y + 45 * (i + 1), order: p.count++ }));
  return chosen;
};
test('Relics use free reachable positions and preserve the map for all clients', () => {
  for (let z = 1; z <= 4; z++)
    for (let seed = 1; seed <= 200; seed++) {
      const m = makeMap(seed * 94371, z <= 2 ? 2 : 3, z);
      assert.equal(m.relics.length, 2);
      assert.ok(!near(m.relics[0], m.relics[1], 989));
      for (const a of m.relics) {
        assert.ok(!m.rocks.some((q) => ellipse(a, q, 137) < 1));
        assert.ok(!m.gifts.some((q) => near(q, a, 148)));
        assert.ok(!near(a, m.dock, 483));
      }
    }
});
test('A flower heals the team and grants one unclaimed light per free hold, only on impact', () => {
  const { g, p, q } = setup(1);
  p.hull = q.hull = 1;
  give(g, q, capacityOf(q));
  const n = g.stars.filter((b) => b.owner === 0).length;
  strike(g, p);
  assert.equal(p.hull, 1);
  p.u = { x: 1, y: 0, a: DASH };
  g.step();
  assert.equal(p.hull, lifeOf(p));
  assert.equal(q.hull, lifeOf(q));
  assert.equal(p.count, 1);
  assert.equal(q.count, capacityOf(q));
  assert.equal(g.usedRelics, 1);
  g.step();
  assert.equal(g.stars.filter((b) => b.owner === 0).length, n - 1);
  assert.equal(p.relics, 1);
  assert.equal(unpack(frame(g, 501), describe(g, 'ABCDE'), g.map).usedRelics, 1);
});
test('Mirror preserves cargo, avoids double teleport and can be used again after cooldown', () => {
  const { g, p, a, b } = setup(2);
  const chain = give(g, p, 3);
  p.dash = 0.15;
  strike(g, p);
  assert.ok(near(p, b, 1));
  assert.ok(!near(p, a, 700));
  assert.ok(chain.every((s) => s.owner === p.id && near(s, p, 168)));
  assert.equal(g.usedRelics, 0);
  p.dash = 0.1;
  strike(g, p);
  assert.ok(near(p, b, 1));
  g.time += 3;
  strike(g, p);
  assert.ok(near(p, a, 1));
  assert.equal(p.relics, 2);
});
test('Bell banks cargo once for the whole crew, using the normal streak and delivery rules', () => {
  const { g, p, q } = setup(3);
  p.dash = 0.2;
  strike(g, p);
  assert.equal(g.usedRelics, 0);
  const chain = [...give(g, p, 2), ...give(g, q, 3)];
  strike(g, p);
  assert.equal(g.total, 5);
  assert.equal(g.lit, 5);
  assert.equal(p.count + q.count, 0);
  assert.equal(p.saved, 2);
  assert.equal(q.saved, 3);
  assert.equal(g.chain, 2);
  assert.ok(chain.every((s) => s.owner === -1));
  assert.equal(g.usedRelics, 1);
  const score = g.score;
  strike(g, p);
  assert.equal(score, g.score);
  assert.equal(g.events.filter((e) => e[0] === 'bank').length, 2);
});
test('Volcanic effect grants faster dashes to both players for a bounded time and survives sync', () => {
  const { g, p, q } = setup(4);
  p.dash = 0.1;
  strike(g, p);
  let s = unpack(frame(g, 500), describe(g, 'ABCDE'), g.map);
  assert.ok(s.players.every((v) => v.ember === 9 && v.safe === 9));
  steer(q, { x: 1, y: 0, a: DASH }, g.map);
  assert.ok(q.boost > 0 && q.boost < 0.51);
  for (let i = 0; i < 10 / STEP; i++) steer(q, IDLE, g.map);
  assert.equal(q.ember, 0);
  steer(q, { x: 1, y: 0, a: DASH }, g.map);
  assert.ok(q.boost > 2);
});

test('After a departure, a new player never deploys on a stationary teammate', () => {
  for (const z of [0, 2, 4, 5]) {
    const g = new Game(),
      a = g.add('A', 1),
      b = g.add('B', 2);
    g.start(93543);
    if (z) g.load(z === 2 ? 2 : 3, z);
    g.remove(a);
    const c = g.add('C', 1);
    assert.ok(dist2(c, b) > 115 ** 2);
  }
});
test('A legitimate rejoin can replace the active transport even at full server occupancy', () => {
  const r = new Rooms();
  const join = { t: 'join', code: '', v: PROTOCOL, name: 'QA', paint: 0 };
  const wire = { send() {}, close() {} };
  const first = r.attach(wire, 0);
  r.accept(first, join, 0);
  const { id, resume } = first.p,
    code = first.room.code;
  for (let i = 1; i < CLIENT_LIMIT; i++) assert.ok(r.attach(wire, 0));
  for (const ticket of [
    { ...join, code },
    { ...join, code, resume: 'bad' },
    { ...join, code: '!!!!!', resume },
  ])
    assert.equal(r.attach(wire, 0, ticket), null);
  const ticket = { ...join, code, resume };
  const restored = r.attach(wire, 10, ticket);
  assert.ok(restored);
  r.accept(restored, ticket, 10);
  assert.equal(restored.p.id, id);
  assert.equal(r.clients.size, CLIENT_LIMIT);
  assert.equal(r.clients.has(first), false);
  r.close();
});
