import { TAU, near, clamp } from '../../shared/math.js';
import { RELICS } from '../../shared/design.js';
import { drawRelic } from '../art/relics.js';
import { drawWarden } from '../art/warden.js';
const { sin, cos, abs } = Math;
const gold = 0xffce75,
  blush = 0xff6945,
  ice = 0x9ffffe;
export function treasure(r, s, t, cam) {
  const a = s.shell;
  if (!a || abs(a.x - cam.cx) > cam.w / cam.z / 2 + 313 || abs(a.y - cam.cy) > cam.h / cam.z / 2 + 313) return;
  const x = a.x,
    y = a.y + sin(t * 1.6) * 7;
  const awake = a.open || a.left > 0;
  const transition = a.open ? clamp((5 - a.left) * 2.8, 0, 1) : 0;
  const w = 137 + 9 * sin(t * 2) + 33 * Math.sin(transition * Math.PI);
  r.draw('light', x, y, 426, 350, 0, awake ? 0.88 : 0.51, awake ? gold : 0x9fbaff, true);
  r.draw('ring', x, y + 47, 143, 41, 0, 0.49, gold, true);
  for (let i = 0; i < 14; i++) {
    const k = i * 1.947 + t * 0.73;
    r.draw(
      'spark',
      x + cos(k) * (i % 3 === 0 ? 47 : 85),
      y + sin(k) * 68,
      9,
      13,
      k,
      0.66 + 0.26 * sin(t * 1.9 + i),
      awake ? gold : ice,
      true,
    );
  }
  if (!a.open) {
    const k = a.left / 5.25;
    r.draw('echo', x, y, 155 + 11 * sin(t * 3), 155 + 11 * sin(t * 3), 0, awake ? 0.72 : 0.24, ice, true);
    if (k > 0)
      for (let i = 0; i < 39 * k; ++i) {
        const f = (i * TAU) / 39;
        r.draw('dot', x + 88 * sin(f), y - 88 * cos(f), 6, 6, 0, 0.92, ice, true);
      }
    r.draw('shell0', x, y, w, w * (1 + 0.03 * sin(t * 3)), 0.062 * sin(t * 1.48));
  } else {
    r.draw('ray', x, y - 134, 207, 355, Math.PI, 0.17 + (0.39 * a.left) / 5, gold, true);
    r.draw('shell1', x, y, w, w, -0.049 * cos(t * 1.75));
    r.draw('spark', x + 8, y - 7, 29, 39, t, 0.8, 0xfffecd, true);
  }
}
export function guardian(r, s, t, v) {
  const w = s.warden;
  if (!w) return 0;
  const { mode, dir, x, y } = w,
    h = v.h / v.z;
  const distance = abs(y - s.me.y);
  const danger = clamp(1.13 - distance / 360, 0, 1);
  if (abs(y - v.cy) > h * 0.5 + 340) return 0;
  const wide = v.w / v.z + 90;
  const charging = mode === 1;
  if (charging || mode === 2) {
    const heat = charging ? clamp(1 - w.timer * 0.39, 0, 1) : 1;
    const intensity = 0.21 + 0.45 * heat + 0.13 * cos(t * 6);
    r.draw('cloud', v.cx, y, wide * 1.92, 277, 0, intensity * 0.67, blush, true);
    for (const sign of [-1, 1]) {
      r.draw('px', v.cx, y + sign * 86, wide, 2.1, 0, intensity, blush, true);
      for (let i = -1; i < Math.ceil(wide / 102) + 1; i++) {
        const u = v.x + i * 102 + ((t * dir * 91) % 102);
        const j = y + sign * 75;
        r.draw('cloud', u, j, 93, 13, 0, intensity, blush, true);
        r.draw('px', u, j - 5, 21, 3.8, dir * 0.44, intensity + 0.15, blush, true);
        r.draw('px', u, j + 5, 21, 3.8, -dir * 0.44, intensity + 0.15, blush, true);
      }
    }
    if (charging) return danger * 0.85;
    for (let i = 0; i < 34; i++) {
      const u = (t * 1.7 + 0.23 * i) % 1;
      const dx = x - dir * (70 + u * 370),
        dy = y + sin(i * 8) * 73 + u * sin(i * 1.7) * 37;
      r.draw('cloud', dx, dy, 139, 3 + (i % 5), 0, 0.52 * (1 - u), i % 4 ? blush : ice, true);
    }
  }
  if (mode === 3) {
    const k = Math.max(0, 1 - w.timer / 2.35);
    r.draw('ring', x, y, 500 * k, 500 * k, 0.1, 1 - k, ice, true);
    for (let i = 0; i < 6; i++)
      r.draw(
        'spark',
        x + 107 * cos(t * 3 + i * 1.047),
        y - 93 + 10 * sin(t * 3 + i * 1.047),
        24,
        27,
        t,
        1,
        ice,
        true,
      );
  }
  r.draw('light', x, y, 600, 364, 0, 0.84, mode === 3 ? ice : blush, true);
  const size = mode === 3 ? 510 * clamp(w.timer / 0.55, 0, 1) : 510;
  if (size > 4) drawWarden(r, x, y, size, t, w.dir, mode === 2 ? 1 : 0, mode === 3 ? 1 : 0);
  return mode === 3 ? 0 : danger * (near(w, s.me, 745) ? 1 : 0.72);
}

export function relayGlow(r, fx, s, t) {
  for (const a of fx) {
    const target = s.players.find((q) => q.id === a.to);
    if (!target) continue;
    const k = a.age / 0.67;
    const start = { x: a.x, y: a.y },
      dx = target.x - a.x,
      dy = target.y - a.y;
    let p = start;
    for (let i = 1; i <= 29; i++) {
      const u = i / 29;
      const n = { x: a.x + dx * u, y: a.y + dy * u - stdArc(u) * 68 };
      const intensity = (1 - k) * Math.max(0, 1 - abs(u - k) * 1.48);
      r.line(p, n, 5, gold, intensity, true);
      r.draw('light', n.x, n.y, 59, 63, 0, intensity * 0.72, gold, true);
      p = n;
    }
    const u = Math.min(1, k * 1.47);
    r.draw('spark', a.x + dx * u, a.y + dy * u - stdArc(u) * 68, 56, 60, t * 2, 1 - k * k, 0xffec94, true);
  }
}
function stdArc(u) {
  return 4 * u * (1 - u);
}

export function relics(r, s, t, cam) {
  const zone = s.map.zone;
  for (const [i, site] of s.map.relics.entries()) {
    const { x, y } = site;
    if (abs(x - cam.cx) > cam.w / cam.z / 2 + 228 || abs(y - cam.cy) > cam.h / cam.z / 2 + 228) continue;
    const { hue } = RELICS[zone],
      phase = t + i * 3;
    const awake = !(s.usedRelics & (1 << i));
    const ready = awake && near(site, s.me, 271) && !s.me.boost;
    const a = awake ? 1 : 0.21;
    r.draw('cloud', x, y + 17, 305, 266, 0, 0.49 * a, 0x0b1630);
    r.draw('light', x, y, 431, 441, 0, (ready ? 0.78 : 0.41) * a, hue, true);
    r.draw('ring', x, y, 223, 223, 0, a * (ready ? 0.98 : 0.56), hue, true);
    r.draw('echo', x, y, 211, 211, phase * 0.24, a * 0.58, hue, true);
    if (awake) {
      // The pair of chevrons echoes the dash control. Four beats gather
      // inward when the pilot is close enough to act.
      for (let n = 0; n < 4; n++) {
        const angle = Math.PI * (n + 0.5) * 0.5 + phase * 0.198,
          u = cos(angle),
          v = sin(angle);
        const d = ready ? 130 - 14 * sin(phase * 4) : 114;
        for (let j = 0; j < 2; j++) {
          const depth = d + j * 11;
          const tip = { x: x + u * depth, y: y + v * depth };
          for (const sign of [-1, 1]) {
            const end = { x: tip.x + u * 8 + sign * v * 9, y: tip.y + v * 8 - sign * u * 9 };
            r.line(tip, end, ready ? 3.5 : 2, ready ? 0xffffe2 : hue, ready ? 0.91 : 0.71, true);
          }
        }
        r.draw('spark', x + u * 86, y + v * 86, 9, 13, angle, 0.71, 0xffe6bb, true);
      }
      for (let n = 0; n < 12; n++) {
        const angle = (TAU * n) / 12 - phase * 0.539;
        const d = 91 + 13 * sin(phase * 1.41 + n * 7);
        r.draw('dot', x + cos(angle) * d, y + sin(angle) * d, 5, 8, angle - 1.6, 0.6, hue, true);
      }
    }
    const bob = sin(phase * 1.27) * 6;
    drawRelic(r, zone, x, y + bob, zone === 2 ? 172 : 148, phase, a);
    if (awake && zone === 4)
      r.draw('light', x, y + bob - 21, 115, 137, 0, 0.46 + 0.22 * cos(t * 4.11), 0xff8c33, true);
    if (awake && zone === 2) r.draw('light', x, y + bob, 135, 135, 0, 0.34 + 0.21 * cos(t * 3), 0x6ab7fa, true);
  }
}

// A pair of fibres wind around the straight path used in the simulation.
// When stone cuts the line, only loose ends remain at the two pilots.
export function threads(r, s, t, reduced) {
  for (const link of s.threads || []) {
    const a = s.players.find((p) => p.id === link.a),
      b = s.players.find((p) => p.id === link.b);
    if (!a || !b || !a.online || !b.online) continue;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const nx = -dy / d,
      ny = dx / d;
    const fade = Math.min(1, link.time * 2.7, (5.25 - link.time) * 5);
    const hot = d > 630 || link.time < 1,
      col = hot ? 0xff9a62 : 0x7dfff8;
    const phase = reduced ? 0 : t * 4;
    const n = Math.max(9, Math.ceil(d / 17));
    let up = a,
      down = a;
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        x = a.x + dx * u,
        y = a.y + dy * u;
      const wobble = Math.sin(u * Math.PI) * Math.sin(u * 19 - phase) * (hot ? 3 : 7);
      const h = { x: x + nx * wobble, y: y + ny * wobble },
        k = { x: x - nx * wobble, y: y - ny * wobble };
      const clipped = link.blocked && (Math.min(i - 1, n - i) * d) / n > 52;
      if (!clipped) {
        const strength = fade * (link.blocked ? 0.31 : 1);
        r.line(up, h, 2.4, col, 0.87 * strength, true);
        r.line(down, k, 1.9, gold, 0.81 * strength, true);
        r.draw('light', x, y, 58, 51, 0, 0.52 * strength, col, true);
        if (i % 3 === 0) r.draw('spark', h.x, h.y, 10, 14, -0.2, 0.91 * strength, 0xfffdce, true);
      }
      up = h;
      down = k;
    }
    if (!link.blocked) {
      for (let j = 0; j < 2; j++) {
        const u = (1 + (j ? -1 : 1) * cos(phase * 0.68)) * 0.5;
        r.draw('light', a.x + dx * u, a.y + dy * u, 84, 78, 0, fade * 0.88, col, true);
        r.draw('spark', a.x + dx * u, a.y + dy * u, 19, 24, 0, fade * 0.97, 0xffffff, true);
      }
    }
  }
}
