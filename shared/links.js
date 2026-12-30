import { near, dist2, crossesRock } from './math.js';
import { capacityOf, slide, trail, rangeOf, chargeOf, lifeOf, DOCK_RADIUS } from './motion.js';

export function pulse(world, p) {
  if (p.pulse > 0 || p.down) return;
  const { players, stars, map, time } = world;
  p.pulse = chargeOf(p);
  p.echo = time;
  const other = players.find(
    (q) => q !== p && q.online && !q.down && !q.escaped && q.echo > time - 1.25 && near(q, p, 360),
  );
  const strength = other ? 1.8 : 1;
  const r = Math.round(rangeOf(p) * strength);
  if (other) {
    p.echo = other.echo = -5;
    p.hull = Math.min(lifeOf(p), p.hull + 1);
    other.hull = Math.min(lifeOf(other), other.hull + 1);
    p.safe = other.safe = 3;
    other.duets++;
    p.duets++;
    world.emit('duet', p, other.id, r);
  } else world.emit('pulse', p, r);
  for (const q of players)
    if (q.down > 0 && q.online && near(p, q, r + 60)) {
      q.down = 0;
      q.hull = lifeOf(q);
      q.safe = 3;
      p.saves++;
      world.emit('revive', q, p.id);
    }
  let slots = Math.min(other || p.mods & 64 ? 2 : 1, capacityOf(p) - p.count);
  if (slots > 0) {
    const targets = stars
      .filter((s) => s.owner === 0 && near(s, p, r) && !crossesRock(p, s, map.rocks, 1))
      .sort((a, b) => dist2(p, a) - dist2(p, b));
    for (const s of targets) {
      s.owner = p.id;
      s.order = p.count++;
      world.emit('hook', s, p.id, p.count);
      if (--slots === 0) break;
    }
  }
  for (const m of world.foes) {
    if (!near(p, m, r + 32)) continue;
    m.stun = Math.max(m.stun, (p.mods & 128 ? 4 : 2.05) * strength);
    m.mode = 0;
    m.timer = m.stun;
    const d = Math.sqrt(dist2(p, m)) || 1;
    m.vx = ((m.x - p.x) * 360) / d;
    m.vy = ((m.y - p.y) * 360) / d;
    world.emit('stun', m, p.id);
  }
  return { r, other };
}

export function cargo(world, p) {
  return world.stars.filter((s) => s.owner === p.id).sort((a, b) => a.order - b.order);
}
export function unlink(world, p, all = false) {
  if (!p.count) return;
  const list = cargo(world, p);
  while (list.length) {
    const s = list.pop();
    s.owner = 0;
    s.order = 0;
    // Carried lights are spectral, but a dropped light must be reachable.
    if (crossesRock(p, s, world.map.rocks, 20)) {
      s.x = p.x;
      s.y = p.y;
    }
    slide(s, world.map, 22);
    s.vx = p.vx * 0.6;
    s.vy = p.vy * 0.6;
    p.count--;
    world.emit('drop', s, p.id);
    if (!all) break;
  }
}
export function follow(world, p) {
  if (!p.count) return;
  let prev = p;
  const chain = cargo(world, p);
  for (const s of chain) {
    trail(s, prev, s.order);
    prev = s;
  }
  if (near(p, world.map.dock, DOCK_RADIUS)) redeem(world, p, chain);
}
export function redeem(world, p, chain = cargo(world, p)) {
  if (!chain.length) return;
  let n = 0;
  for (const s of chain) {
    s.owner = -1;
    n += s.rare ? 2 : 1;
  }
  const total = chain.length;
  p.count = 0;
  const pts =
    (n * (100 + 35 * (total - 1)) +
      chain.filter((s) => s.passed).length * 65 +
      chain.filter((s) => s.woven).length * 120) *
    (world.map.tide === 4 ? 2 : 1);
  p.best = Math.max(p.best, total);
  p.saved += total;
  world.score += pts;
  world.lit += total;
  world.emit('bank', p, total, pts);
}
