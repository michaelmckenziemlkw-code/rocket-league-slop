import { near, dist2, crossesRock } from './math.js';
import { capacityOf } from './motion.js';

// Pick one reachable teammate, favouring the biggest gain towards home.
// A handoff can only go forwards. The next pilot never has cargo taken away.
export function receiver(world, p) {
  if (!p.count || p.down || p.escaped) return;
  const { dock, rocks } = world.map;
  let to,
    best = Math.sqrt(dist2(p, dock)) - 82;
  for (const q of world.players) {
    if (
      q === p ||
      q.id === p.id ||
      !q.online ||
      q.down ||
      q.escaped ||
      q.count >= capacityOf(q) ||
      !near(p, q, 538)
    )
      continue;
    const d = Math.sqrt(dist2(q, dock));
    if (d >= best || crossesRock(p, q, rocks, 4)) continue;
    best = d;
    to = q;
  }
  return to;
}
export function handoff(g, p) {
  const to = receiver(g, p);
  if (!to) return false;
  const s = g.stars.find((b) => b.owner === p.id && b.order === p.count - 1);
  if (!s) return false;
  s.order = to.count++;
  s.owner = to.id;
  s.x = to.x;
  s.y = to.y + 43;
  s.vx = to.vx;
  s.vy = to.vy;
  p.count--;
  if (!s.passed) p.passes++;
  s.passed = true;
  g.emit('pass', p, to.id, s.id);
  return true;
}

export const inReach = (q, p, rocks, r) => near(q, p, r) && !crossesRock(q, p, rocks, 2);
// The golden shell's two locks stay open long enough to echo yourself.
// A synchronized pulse also opens both locks and gives the crew a bonus.
export function resonate(g, p, hit) {
  const a = g.shell;
  if (!a || a.open || !inReach(a, p, g.map.rocks, hit.r + 21)) return;
  if (!hit.other && a.until <= g.time) {
    a.until = g.time + 5.25;
    a.by = p.id;
    g.emit('lock', a, p.id);
    return;
  }
  a.open = true;
  a.until = g.time + 5;
  const ally = hit.other || g.players.find((q) => q.id !== p.id && q.id === a.by);
  p.finds++;
  if (ally) ally.finds++;
  const points = ally ? 1100 : 700;
  g.score += points;
  for (const q of g.players) if (q.online && !q.down) q.safe = Math.max(q.safe, 5);
  for (const m of g.foes) {
    m.stun = Math.max(5, m.stun);
    m.mode = 0;
    m.timer = m.stun;
  }
  g.emit('pearl', a, points, p.id);
}
