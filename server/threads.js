import { capacityOf } from '../shared/motion.js';
import { crossesRock, dist2, near } from '../shared/math.js';

// A duet leaves a short-lived fishing line between two pilots. Each pilot
// can be part of just one pair. One free star can be caught per line.
export function spin(g, p, q) {
  if (g.phase !== 'dive' || !q || p.escaped || q.escaped) return;
  g.threads = g.threads.filter((v) => v.a !== p && v.a !== q && v.b !== p && v.b !== q);
  g.threads.push({ a: p, b: q, born: g.time, until: g.time + 5.25, blocked: false });
}
function capture(g, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = dx * dx + dy * dy;
  if (len < 112 ** 2 || (a.count >= capacityOf(a) && b.count >= capacityOf(b))) return false;
  for (const s of g.stars) {
    if (s.owner || s.woven) continue;
    const u = ((s.x - a.x) * dx + (s.y - a.y) * dy) / len;
    if (u <= 0.06 || u >= 0.94) continue;
    if ((s.x - a.x - u * dx) ** 2 + (s.y - a.y - u * dy) ** 2 > 51 ** 2) continue;
    let to;
    const preferA = a.count < b.count || (a.count === b.count && dist2(a, s) < dist2(b, s));
    for (const p of preferA ? [a, b] : [b, a]) {
      if (p.count < capacityOf(p) && !crossesRock(p, s, g.map.rocks, 2)) {
        to = p;
        break;
      }
    }
    if (!to) continue;
    s.woven = true;
    s.owner = to.id;
    s.order = to.count++;
    a.weaves++;
    b.weaves++;
    g.emit('weave', { id: to.id, x: s.x, y: s.y }, to === a ? b.id : a.id, s.id);
    return true;
  }
  return false;
}
export function stepThreads(g) {
  for (let i = g.threads.length - 1; i >= 0; i--) {
    const link = g.threads[i],
      { a, b } = link;
    if (!a.online || !b.online || a.down || b.down || g.time >= link.until || !near(a, b, 720)) {
      g.threads.splice(i, 1);
      continue;
    }
    link.blocked = crossesRock(a, b, g.map.rocks, 5);
    if (!link.blocked && g.time - link.born >= 0.18 && capture(g, a, b)) g.threads.splice(i, 1);
  }
}
