import { suggestLight } from '../shared/course.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';
import { initEncounters, stepWarden } from '../server/events.js';
import { receiver } from '../shared/cooperation.js';
import { CALL, SONAR } from '../shared/motion.js';
import { describe, unpack, frame } from '../shared/wire.js';
import { makeMap } from '../shared/world.js';
function setup(n = 2) {
  const g = new Game();
  for (let i = 0; i < n; ++i) g.add('P' + i, i);
  g.start(684151);
  return g;
}
test('A relay requires a closer pilot with room. Points are awarded once, at home', () => {
  const g = setup(3),
    [p, q, z] = g.players,
    d = g.map.dock;
  p.x = d.x;
  p.y = d.y + 486;
  p.count = 1;
  q.x = d.x;
  q.y = d.y + 223;
  z.x = d.x;
  z.y = d.y + 538;
  g.stars[0].owner = p.id;
  assert.equal(receiver(g, p), q);
  q.count = 3;
  assert.equal(receiver(g, p), undefined);
  q.count = 0;
  p.u.a = CALL;
  g.step();
  assert.equal(p.passes, 1);
  assert.equal(p.count, 0);
  assert.equal(q.count, 1);
  assert.equal(g.score, 0);
  assert.equal(g.stars[0].owner, q.id);
  assert.equal(receiver(g, q), undefined);
  Object.assign(q, d);
  g.step();
  assert.equal(g.score, 165);
  assert.equal(g.lit, 1);
  assert.equal(g.events.filter((e) => e[0] === 'pass').length, 1);
});
test('Two synchronized pulses and two separated pulses open the treasure at different scores', () => {
  for (const solo of [true, false]) {
    const g = setup(solo ? 1 : 2),
      [p, q] = g.players;
    g.foes = [];
    g.stars = [];
    const near = { x: g.shell.x, y: g.shell.y };
    Object.assign(p, near);
    p.u.a = SONAR;
    g.step();
    assert.equal(g.shell.open, false);
    assert.equal(g.shell.by, p.id);
    if (!solo) Object.assign(q, near);
    else for (let j = 0; j < 175; j++) g.step();
    const pilot = q || p;
    Object.assign(pilot, near);
    pilot.u.a = SONAR;
    g.step();
    assert.ok(g.shell.open);
    assert.ok(g.players.every((b) => b.finds === 1));
    assert.equal(g.score, solo ? 700 : 1100);
    const score = g.score;
    p.pulse = 0;
    p.u.a = SONAR;
    g.step();
    assert.equal(g.score, score);
  }
});
test('The guardian signals its lane, can be interrupted, hurts only during a pass', () => {
  const g = setup(1),
    [p] = g.players;
  g.load(3, 3);
  g.foes = [];
  g.stars = [];
  p.safe = 0;
  Object.assign(p, { x: g.map.dock.x, y: g.map.dock.y + 454 });
  const w = g.warden;
  w.timer = 0;
  stepWarden(g);
  assert.equal(w.mode, 1);
  assert.equal(p.hull, 3);
  w.timer = 0;
  stepWarden(g);
  w.x = p.x - w.dir * 147;
  w.y = p.y;
  p.u.a = SONAR;
  g.step();
  assert.equal(w.mode, 3);
  assert.equal(p.blocks, 1);
  assert.equal(p.hull, 3);
  w.mode = 2;
  w.x = p.x;
  w.y = p.y;
  w.timer = 1;
  stepWarden(g);
  assert.equal(p.hull, 2);
  stepWarden(g);
  assert.equal(p.hull, 2);
});
test('An encore rolls forward the score, changes each rule and resets personal progress', () => {
  const g = setup();
  g.score = 1234;
  g.players[0].saved = 4;
  g.end(true);
  assert.ok(g.start(38264, 1, false, true));
  assert.equal(g.series, 2234);
  assert.equal(g.lap, 2);
  assert.equal(g.score, 0);
  assert.equal(g.players[0].saved, 0);
  const seen = new Set();
  for (const [stage, zone] of [
    [1, 0],
    [2, 1],
    [3, 4],
  ]) {
    g.load(stage, zone);
    const a = describe(g, 'AAAAA'),
      snap = unpack(frame(g, 1000), a, makeMap(g.seed, g.stage, g.zone, a.lap));
    assert.equal(snap.players[0].tide, g.map.tide);
    assert.ok(g.map.tide);
    seen.add(g.map.tide);
    assert.ok(snap.shell && !snap.shell.open);
  }
  assert.equal(seen.size, 3);
  g.end(false);
  g.start(348593, 1, false, true);
  assert.equal(g.lap, 1);
  assert.equal(g.series, 0);
});

test('Nearby pilots get distinct suggestions without reserving any stars', () => {
  const g = setup(3);
  g.map.rocks = [];
  g.players.forEach((p) => {
    p.x = 1000;
    p.y = 1020;
  });
  g.stars = [0, 1, 2].map((n) => ({ x: 1000 + 245 * (n - 1), y: 1340, id: n + 1, owner: 0 }));
  const picks = () => g.players.map((p) => suggestLight(g, p)?.id);
  const a = picks();
  assert.equal(new Set(a).size, 3);
  g.players.reverse();
  assert.deepEqual(picks(), a.reverse());
  assert.equal(
    g.stars.every((s) => s.owner === 0),
    true,
  );
  g.stars[0].owner = 2;
  g.stars[2].x += 1950;
  assert.deepEqual(picks(), [2, 2, 2]);
  g.players[0].online = false;
  g.players[1].down = 3;
  assert.deepEqual(picks(), [undefined, undefined, 2]);
});
test('A nearby clear route can outrank a star on the other side of a rock', () => {
  const g = setup(1);
  const p = g.players[0];
  Object.assign(p, { x: 400, y: 550 });
  g.stars = [
    { x: 700, y: 550, id: 1, owner: 0 },
    { x: 400, y: 908, id: 2, owner: 0 },
  ];
  g.map.rocks = [{ x: 560, y: 550, rx: 62, ry: 81 }];
  assert.equal(suggestLight(g, p).id, 2);
  g.map.rocks = [];
  assert.equal(suggestLight(g, p).id, 1);
});
