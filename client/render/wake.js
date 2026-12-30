import { clamp } from '../../shared/math.js';

const { sin, cos, hypot, atan2 } = Math;
const span = 1.05;

// A distance-limited path follows bends in the actual course. The ribbons
// end naturally on braking, and never bridge a teleport or a reconnect.
export class WakePath {
  points = [];
  seq = 0;
  add(p, t) {
    const list = this.points;
    const prev = list.at(-1);
    const gap = prev ? hypot(p.x - prev.x, p.y - prev.y) : 0;
    if (gap > 195 || (prev && t - prev.at > 0.35)) list.length = 0;
    if (!list.length || (gap > 4 && t - prev.at >= 1 / 32)) {
      list.push({ n: this.seq++, x: p.x, y: p.y, at: t });
    }
    while (list.length && t - list[0].at > span) list.shift();
    return list;
  }
}
function wake(r, type, points, t, scale, strength) {
  if (points.length < 2) return;
  const { draw } = r;
  let previous, twin, low;
  for (let i = points.length - 1; i >= 0; i--) {
    const a = points[i];
    const b = points[i + 1] || a;
    const u = clamp((t - a.at) / span, 0, 1);
    const life = (1 - u * u) * strength;
    const k = a.n;
    const bend = sin(6.7 * k) * u;
    const x = a.x + scale * bend * 12;
    const y = a.y + scale * (u * -18 + 5 * sin(u * 7.5 + t * 1.8));
    switch (type) {
      case 1: {
        const d = scale * (9 + 12 * (1 - u)) * (0.85 + 0.27 * cos(4 * t + k));
        const yy = y + (16 * sin(13.45 * k) - 25 * u) * scale;
        draw('spark', x, yy, d, d * 1.06, u * 1.2, life * 0.94, k % 3 ? 0xffc252 : 0xfffbc1, true);
        if (k % 2) draw('light', x, yy, 3.8 * d, 3.8 * d, 0, life * 0.57, 0xffb33e, true);
        break;
      }
      case 2:
      case 5: {
        const aurora = type === 5;
        const dy = (13 + 7 * u) * sin(10 * u - 4.1 * t) * scale;
        const path = { x: a.x + dy * 0.32, y: y + dy };
        const path2 = { x: a.x - dy * 0.32, y: y - dy };
        const middle = { x: a.x, y };
        const top = aurora ? 0x40ffac : 0xfe87d5;
        const bottom = aurora ? 0x956eff : 0x64fffb;
        if (previous) {
          if (aurora) {
            draw('light', path.x, path.y - 7 * scale, 68 * scale, 90 * scale, 0, life * 0.26, top, true);
            draw('light', path2.x, path2.y + 9 * scale, 52 * scale, 76 * scale, 0, life * 0.33, bottom, true);
            r.line(low, middle, scale * (1 - u) * 5, 0x98f9ff, life * 0.43, true);
          }
          r.line(previous, path, scale * (1.5 + (1 - u) * 2.2), top, life * 0.65, true);
          r.line(twin, path2, scale * (1.5 + (1 - u) * 2.2), bottom, life * 0.67, true);
          if (!(k % 4)) {
            const size = (aurora ? 19 : 11) * scale;
            draw(aurora ? 'spark' : 'bubble', path2.x, path2.y, size, size, -0.07, life, bottom, true);
          }
        }
        low = middle;
        previous = path;
        twin = path2;
        break;
      }
      case 3: {
        const order = points.length - i;
        if (![3, 7, 10, 14, 18, 21].includes(order)) break;
        const height = (order % 3 ? 17 : 12) * scale;
        const angle = atan2(b.y - a.y, b.x - a.x) + 0.14 * sin(order + t * 5);
        const yy = y + scale * (17 * sin(order * 6.93 + 3 * t) + 8);
        draw('light', x, yy, height * 4, height * 3, 0, life * 0.54, 0x51f9ed, true);
        draw('fish', x, yy, -height * (1.59 + 0.15 * sin(11 * t + order)), height, angle, life);
        break;
      }
      case 4: {
        const col = [0xff91bc, 0xff6694, 0xffe6d5][k % 3];
        const dy = scale * (sin(39.58 * k) * (8 + 22 * u) + u * u * 38);
        const ang = 3.5 * u + k * 0.54;
        const l = scale * (10 + 5 * sin(k * 14.7));
        const width = l * (0.34 + 0.35 * Math.abs(cos(k * 3.1 + t * 4)));
        draw('dot', x, y + dy, l, width, ang, life, col);
        draw(
          'dot',
          x + scale * 5 * cos(ang - 0.72),
          y + dy + scale * 5 * sin(ang - 0.72),
          l,
          width,
          ang - 0.97,
          life,
          col,
        );
        draw('light', x, y + dy, l * 3.1, l * 3.1, 0, life * 0.52, col, true);
        if (k % 3 === 0) draw('spark', x, y + dy, l * 1.5, l * 1.5, -0.07, life, 0xffce73, true);
      }
    }
  }
}

export function paintWakes(r, s, paths, t, reduced) {
  for (const id of paths.keys()) {
    if (!s.players.some((p) => p.id === id && p.online && p.wake && !p.escaped && !p.down)) paths.delete(id);
  }
  for (const p of s.players) {
    if (!p.wake || !p.online || p.down || p.escaped) continue;
    if (!paths.has(p.id)) paths.set(p.id, new WakePath());
    const list = paths.get(p.id).add(p, t);
    if (p.x < r.x - 460 || p.y < r.y - 460 || p.x > r.x + r.w / r.z + 460 || p.y > r.y + r.h / r.z + 460)
      continue;
    const opacity = (p.count ? 0.52 : 0.83) * (reduced ? 0.48 : 1);
    wake(r, p.wake, list, t, 1, opacity);
  }
}
export function displayWake(r, type, x, y, w, t, focus) {
  if (!type || focus < 0.03) return;
  const scale = w / 143;
  const list = [];
  for (let i = 0; i < 24; i++) {
    const age = (23 - i) / 24;
    list.push({
      x: x - (0.39 + 0.8 * age) * w,
      y: y + (0.09 + 0.11 * sin(t * 1.6 - age * 4.4)) * w,
      at: t - age * span,
      n: i,
    });
  }
  wake(r, type, list, t, scale, focus * 0.92);
}
