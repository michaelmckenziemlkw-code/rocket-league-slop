import { clamp, dist2, ellipse, near, random, unit, crossesRock } from '../shared/math.js';
import { waypoint } from '../shared/course.js';
import { STEP, slide } from '../shared/motion.js';
import { inReach } from '../shared/cooperation.js';
import { CALF_REACH, CALF_BONUS, CALF_TEAM_BONUS } from '../shared/design.js';

// A side encounter. Give the calf a clear berth and at least one nearby star.
// Use a separate stream so adding the encounter cannot reorder any other draw.
export function makeCalf(map) {
  if (map.stage !== 2 || map.zone === 5) return null;
  const rng = random(map.key ^ 0x70aa81f1);
  let best = -Infinity,
    pos;
  for (let i = 0; i < 78; i++) {
    const area = i < 50;
    const candidate = {
      x: Math.round(map.width * rng(area ? 0.18 : 0.1, area ? 0.82 : 0.9)),
      y: Math.round(map.height * rng(0.48, 0.81)),
    };
    const berth = map.rocks.reduce((v, r) => Math.min(v, ellipse(candidate, r, area ? 130 : 78)), Infinity);
    if (
      berth < 1 ||
      map.relics.some((q) => near(q, candidate, 258)) ||
      map.gifts.some((q) => near(q, candidate, 171))
    )
      continue;
    const light = Math.sqrt(Math.min(...map.stars.map((s) => dist2(candidate, s))));
    if (light < 123) continue;
    const cover = map.foes.some((f) => near(f, candidate, 185)) ? -164 : 0;
    const weight =
      cover -
      Math.abs(185 - light) +
      Math.min(3, berth) * 22 -
      Math.abs(candidate.y - map.height * 0.61) * 0.12;
    if (weight > best) {
      best = weight;
      pos = candidate;
    }
  }
  if (!pos) return null;
  return {
    ...pos,
    vx: 0,
    vy: 0,
    mode: 0,
    dir: pos.x < map.dock.x ? 1 : -1,
    guide: 0,
    first: 0,
    called: -5,
    turnAt: 0,
    far: 0,
  };
}
// Pulses only claim a follower when there is a clear path for the sound.
// A friend closer to home can take the lead, even with no free cargo slots.
export function callCalf(g, p, hit) {
  const a = g.calf;
  if (!a || a.mode === 2 || a.guide === p.id || g.time - a.called < 0.82) return;
  const limit = a.mode === 0 ? hit.r + 55 : CALF_REACH;
  if (!inReach(a, p, g.map.rocks, limit)) return;
  const prev = g.players.find((q) => q.id === a.guide && q.online && !q.down);
  if (prev && near(a, prev, 420) && Math.sqrt(dist2(prev, g.map.dock)) < Math.sqrt(dist2(p, g.map.dock)) + 90)
    return;
  const waking = a.mode === 0;
  if (waking) a.first = p.id;
  a.mode = 1;
  a.guide = p.id;
  a.called = g.time;
  a.far = 0;
  a.turnAt = 0;
  g.emit(waking ? 'calfWake' : 'calfCall', a, p.id);
}
function thank(g, a) {
  const together = a.first !== a.guide;
  const bonus = CALF_BONUS + (together ? CALF_TEAM_BONUS : 0);
  g.rescued = true;
  for (const p of g.players) if (p.online) p.family = true;
  a.mode = 2;
  a.homeAt = g.time;
  a.vx = a.vy = 0;
  g.score += bonus;
  g.emit('calfHome', a, bonus, a.guide);
  g.dirty = true;
}
export function stepCalf(g) {
  const a = g.calf;
  if (!a || a.mode === 0) return;
  if (a.mode === 2) {
    if (g.time - a.homeAt > 3.1) g.calf = null;
    return;
  }
  const dock = g.map.dock;
  let pilot = g.players.find((p) => p.id === a.guide && p.online && !p.down);
  if (pilot) {
    if (near(a, pilot, 509)) a.far = 0;
    else a.far += STEP;
    if (a.far > 1.3) pilot = null;
  }
  if (!pilot) {
    if (a.guide) {
      g.emit('calfWait', a, a.guide);
      a.guide = 0;
    }
    a.vx *= 0.89;
    a.vy *= 0.89;
  } else {
    if (near(a, dock, 193)) {
      thank(g, a);
      return;
    }
    const home = near(pilot, dock, 250);
    const target = home ? dock : pilot;
    // Reuse a corner for a few steps. A moving escort otherwise needs no
    // graph search, and its normal arrival spacing leaves room for cargo.
    if (g.time >= a.turnAt || home !== a.home) {
      a.home = home;
      a.way = crossesRock(a, target, g.map.rocks, 25) ? waypoint(g.map, a, target) : target;
      a.turnAt = g.time + 0.18;
    }
    const dx = a.way.x - a.x,
      dy = a.way.y - a.y;
    const d = Math.hypot(dx, dy),
      dir = unit(dx, dy);
    const direct = a.way === target;
    const rest = home || !direct ? 0 : 128;
    const speed = clamp((d - rest) * 3.1, 0, home ? 322 : 275);
    a.vx += (dir.x * speed - a.vx) * 0.146;
    a.vy += (dir.y * speed - a.vy) * 0.146;
    if (d < 48) a.turnAt = 0;
    if (Math.abs(a.vx) > 26) a.dir = a.vx < 0 ? -1 : 1;
  }
  a.x += STEP * a.vx;
  a.y += STEP * a.vy;
  slide(a, g.map, 23);
}
