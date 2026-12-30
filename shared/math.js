export const TAU = Math.PI * 2;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const mix = (x, y, t) => x + (y - x) * t;
export const dist2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
export const near = (p, q, r) => dist2(p, q) <= r * r;
export function random(seed) {
  let s = seed | 0;
  return function rand(a = 0, b = 1) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
export function shuffle(items, r) {
  const v = items.slice();
  for (let i = v.length - 1; i > 0; i--) {
    const j = Math.floor(r(0, i + 1));
    [v[i], v[j]] = [v[j], v[i]];
  }
  return v;
}
export function unit(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}
export function ellipse(p, rock, r = 0) {
  return ((p.x - rock.x) / (rock.rx + r)) ** 2 + ((p.y - rock.y) / (rock.ry + r)) ** 2;
}
export function crossesRock(a, b, rocks, padding = 0) {
  for (const c of rocks) {
    const u = c.rx + padding,
      v = c.ry + padding;
    if (
      Math.max(a.x, b.x) < c.x - u ||
      Math.min(a.x, b.x) > c.x + u ||
      Math.max(a.y, b.y) < c.y - v ||
      Math.min(a.y, b.y) > c.y + v
    )
      continue;
    const x = (a.x - c.x) / u,
      y = (a.y - c.y) / v,
      dx = (b.x - a.x) / u,
      dy = (b.y - a.y) / v;
    const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if ((x + dx * t) ** 2 + (y + dy * t) ** 2 < 1) return true;
  }
  return false;
}
