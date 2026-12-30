import { near, dist2, unit, crossesRock } from '../shared/math.js';
import { SONAR, DASH, rangeOf, capacityOf } from '../shared/motion.js';
import { waypoint } from '../shared/course.js';

export function driver(g, p, opts = {}) {
  const x = p.x,
    y = p.y;
  const rise = g.phase === 'rise';
  const friends = g.players.filter((q) => q.online && q.id !== p.id);
  const rr = rangeOf(p);
  let a = 0;
  let target = g.map.dock;
  if (!rise) {
    const waiting = g.stars.filter((s) => s.owner === 0).sort((a, b) => dist2(p, a) - dist2(p, b));
    const s =
      waiting.find((s) => !friends.some((q) => !q.down && dist2(q, s) < dist2(p, s) * 0.8 && q.count < 3)) ||
      waiting[0];
    const canTake = s && p.count < capacityOf(p);
    if (canTake && (!p.count || (dist2(p, s) < opts.greed ** 2 && p.count < g.quota - g.lit))) target = s;
    if (canTake && waiting.some((q) => near(q, p, rr - 12) && !crossesRock(q, p, g.map.rocks, 3))) a |= SONAR;
    const down = friends.find((q) => q.down && near(q, p, 390));
    if (down) {
      target = down;
      if (near(p, down, rr)) a |= SONAR;
    }
  }
  if (g.foes.some((m) => !m.stun && near(m, p, 141))) a |= SONAR;
  const next = waypoint(g.map, p, target);
  const aim = unit(next.x - x - p.vx * 0.085, next.y - y - p.vy * 0.085);
  if (!opts.slow && dist2(next, p) > 280 ** 2 && p.boost < 0.01) a |= DASH;
  if (!rise && target !== g.map.dock && near(p, target, 100) && !a && p.pulse > 0.05) return { x: 0, y: 0, a };
  return { ...aim, a };
}
