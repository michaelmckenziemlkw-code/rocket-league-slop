import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/game.js';
import { callCalf, makeCalf } from '../server/calf.js';
import { CALF_REACH, CALF_BONUS, CALF_TEAM_BONUS, SKILLS } from '../shared/design.js';
import { SONAR, rangeOf } from '../shared/motion.js';
import { waypoint } from '../shared/course.js';
import { near, unit, ellipse } from '../shared/math.js';
import { describe, frame, unpack } from '../shared/wire.js';

function setup() {
  const g = new Game();
  const p = g.add('Один', 0),
    q = g.add('Два', 1);
  g.start(118499);
  g.load(2, 1);
  g.foes = [];
  g.gifts = [];
  g.map.rocks = [];
  g.map.flows = [];
  for (const a of g.stars) Object.assign(a, { x: 2380, y: 1490 });
  const a = g.calf;
  Object.assign(a, { x: 1000, y: 1000 });
  Object.assign(g.map.dock, { x: 1000, y: 200 });
  Object.assign(p, { x: 1000, y: 800 });
  Object.assign(q, { x: 1000, y: 1080 });
  return { g, p, q, a };
}
function steps(g, n) {
  for (let i = 0; i < n; i++) g.step();
}
function whistle(g, p) {
  callCalf(g, p, { r: rangeOf(p) });
}
function read(g) {
  return unpack(frame(g, 5), describe(g, 'TEST'), g.map);
}
test('Both branches offer the same deterministic encounter on every client, away from other props', () => {
  const g = new Game();
  g.add('А', 0);
  g.start(5644);
  assert.equal(g.calf, null);
  for (let i = 1; i <= 180; i++) {
    g.seed = 481739 * i;
    g.load(2, (i % 2) + 1);
    const a = g.calf;
    assert.ok(a);
    assert.deepEqual(makeCalf(g.map), a);
    assert.ok(!g.map.rocks.some((r) => ellipse(a, r, 78) < 1));
    assert.ok(!g.map.gifts.some((r) => near(a, r, 171)));
    assert.ok(!g.map.relics.some((r) => near(a, r, 258)));
    assert.ok(!g.map.stars.some((r) => near(a, r, 122)));
    assert.equal(read(g).calf.mode, 0);
  }
  g.load(3, 3);
  assert.equal(read(g).calf, null);
});
test('A pulse cannot claim the calf beyond range or through rock', () => {
  const { g, p, a } = setup();
  g.map.rocks = [{ x: 1000, y: 900, rx: 38, ry: 45 }];
  whistle(g, p);
  assert.equal(a.mode, 0);
  g.map.rocks = [];
  p.y = 680;
  whistle(g, p);
  assert.equal(a.mode, 0);
  p.mods |= 1;
  p.u.a = SONAR;
  g.step();
  assert.equal(read(g).calf.guide, p.id);
  assert.equal(a.first, p.id);
  assert.equal(a.mode, 1);
  assert.equal(g.events.filter((e) => e[0] === 'calfWake').length, 1);
});
test('A friend can lead toward home. No immediate reclaims or reward loops', () => {
  const { g, p, q, a } = setup();
  whistle(g, p);
  steps(g, 8);
  q.y = 647;
  whistle(g, q);
  assert.equal(a.guide, p.id);
  steps(g, 46);
  q.y = 937;
  whistle(g, q);
  assert.equal(a.guide, p.id);
  q.y = 668;
  whistle(g, q);
  assert.equal(a.guide, q.id);
  assert.equal(read(g).calf.guide, q.id);
  q.y = 298;
  steps(g, 145);
  const bonus = CALF_BONUS + CALF_TEAM_BONUS;
  assert.equal(g.score, bonus);
  assert.ok(g.rescued && q.family && p.family);
  assert.equal(read(g).calf.mode, 2);
  assert.ok(read(g).calf.age > 0);
  whistle(g, p);
  steps(g, 195);
  assert.equal(g.calf, null);
  assert.equal(g.score, bonus);
  assert.deepEqual(
    g.events.filter((e) => e[0] === 'calfHome').map((e) => e.slice(4)),
    [[bonus, q.id]],
  );
  g.load(3, 4);
  assert.ok(describe(g, 'TEST').rescued);
  g.end(true);
  assert.ok(describe(g, 'TEST').roster.every((q) => q.family));
  assert.equal(g.score, Math.round((bonus + 1000) * SKILLS[g.skill].factor));
  assert.ok(g.start(1281));
  assert.equal(g.rescued, false);
  assert.equal(p.family, false);
});
test('Waits when a guide disappears. A short gap, returning or switching guides never teleports the calf', () => {
  const { g, p, q, a } = setup();
  whistle(g, p);
  steps(g, 60);
  g.disconnect(p, true);
  g.step();
  assert.equal(a.guide, 0);
  assert.equal(g.events.at(-1)[0], 'calfWait');
  steps(g, 6);
  g.returnPlayer(p);
  Object.assign(p, { x: a.x + CALF_REACH + 1, y: a.y });
  whistle(g, p);
  assert.equal(a.guide, 0);
  p.x = a.x + CALF_REACH - 3;
  whistle(g, p);
  assert.equal(a.guide, p.id);
  p.x = a.x + 1600;
  steps(g, 45);
  assert.equal(a.guide, p.id);
  steps(g, 45);
  assert.equal(a.guide, 0);
  assert.equal(q.family, false);
  assert.equal(g.score, 0);
  assert.equal(g.events.filter((e) => e[0] === 'calfWait').length, 2);
});
test('Solo escort follows real input and navigates generated terrain on either branch', () => {
  for (const seed of [37662, 71, 83561, 1642219]) {
    const g = new Game(),
      p = g.add('Я', 0);
    g.start(seed);
    g.load(2, 1 + (seed % 2));
    g.foes = [];
    const a = g.calf;
    for (let t = 0; t < 2400 && !g.rescued; t++) {
      const target = a.guide ? g.map.dock : a;
      if (t % 6 === 0) {
        const next = waypoint(g.map, p, target);
        p.u = { ...unit(next.x - p.x - p.vx * 0.085, next.y - p.y - p.vy * 0.085), a: 0 };
        if (target === a && near(a, p, a.mode ? 437 : 238) && !p.pulse) p.u.a = SONAR;
        if (a.guide && near(p, g.map.dock, 90)) p.u = { x: 0, y: 0, a: 0 };
      }
      g.step();
      assert.ok(!g.map.rocks.some((r) => ellipse(a, r, 22) < 0.999));
    }
    assert.ok(g.rescued);
    assert.equal(g.events.find((e) => e[0] === 'calfHome')[4], CALF_BONUS);
  }
});
