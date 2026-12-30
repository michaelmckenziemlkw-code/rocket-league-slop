import { capacityOf, lifeOf } from '../shared/motion.js';
import { near, dist2 } from '../shared/math.js';
import { cargo } from '../shared/links.js';

// Strike a relic with a dash. The trigger is checked by the room on each
// fixed step, independently of the client's map or frame rate.
export function strike(g, p) {
  if (!p.dash || p.warpUntil > g.time || !g.map.relics.length) return;
  const sites = g.map.relics;
  const i = sites.findIndex((a, k) => !(g.usedRelics & (1 << k)) && near(a, p, 110));
  if (i < 0) return;
  const point = sites[i],
    at = { ...point, id: p.id };
  const active = g.players.filter((q) => q.online && !q.down && !q.escaped);
  switch (g.zone) {
    case 1:
      // Transfer one unclaimed light per pilot. Never mint an extra one.
      for (const q of active) {
        q.hull = lifeOf(q);
        if (q.count >= capacityOf(q)) continue;
        const free = g.stars.filter((a) => a.owner === 0).sort((a, b) => dist2(q, a) - dist2(q, b))[0];
        if (!free) continue;
        Object.assign(free, { x: q.x, y: q.y + 54, vx: q.vx, vy: q.vy, owner: q.id, order: q.count++ });
        g.emit('hook', free, q.id, q.count);
      }
      break;
    case 2: {
      const target = sites[1 - i];
      if (!target) return;
      g.emit('mirrorIn', at);
      const shiftX = target.x - p.x,
        shiftY = target.y - p.y;
      for (const s of cargo(g, p)) {
        s.x += shiftX;
        s.y += shiftY;
      }
      p.x = target.x;
      p.y = target.y;
      p.dash = 0;
      p.vx *= 0.29;
      p.vy *= 0.29;
      p.safe = Math.max(p.safe, 1.86);
      p.warpUntil = g.time + 1.6;
      p.relics |= 1 << (g.zone - 1);
      g.emit('relic', p, g.zone, i);
      return;
    }
    case 3: {
      if (!active.some((q) => q.count)) return;
      for (const q of active) if (q.count) g.deposit(q, true);
      break;
    }
    case 4:
      for (const q of active) {
        q.ember = 9;
        q.safe = Math.max(q.safe, q.ember);
        q.boost = Math.min(q.boost, 0.32);
      }
      break;
    default:
      return;
  }
  g.usedRelics |= 1 << i;
  p.relics |= 1 << (g.zone - 1);
  g.emit('relic', at, g.zone, i);
}
