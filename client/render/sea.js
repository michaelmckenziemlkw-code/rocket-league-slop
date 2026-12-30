import { random, clamp, TAU, mix } from '../../shared/math.js';
import { showWhale } from '../art/whale.js';
import { drawSub, drawStar } from '../art/actors/index.js';

const palette = [
  [0x77f6e5, 0x0b5b79, 0x051535, 0x55ffe0],
  [0xffc7a6, 0x784579, 0x1e0e35, 0xfea378],
  [0xb2f8ff, 0x215c94, 0x09133f, 0x69e2ff],
  [0xc4bcff, 0x413889, 0x100c32, 0xc799ff],
  [0xffae6c, 0x8e354a, 0x200f2d, 0xff8167],
  [0xfff6b6, 0x1397b0, 0x102255, 0xffd69a],
];
const r0 = random(673432);
const dust = Array.from({ length: 470 }, () => [r0(), r0(), r0(), r0(), r0()]);
const mod = (x) => x - Math.floor(x);
const { sin, cos } = Math;
export function ocean(zone, time, x = 0, y = 0, depth = 0.06, sun = 0.66, reduce = false) {
  const [high, mid, low, glow] = palette[zone];
  return { high, mid, low, glow, depth, sun, zone, time, x, y, ripple: reduce ? 0 : 1, hurt: 0 };
}
export function rays(r, b) {
  const { w, h, draw } = r,
    { time: t, sun, high, depth } = b,
    amount = (r.gl ? 0.11 : 0.75) * (1 - 0.89 * depth);
  for (let i = 0; i < 11; i++) {
    const k = i / 10 - 0.52,
      d = (k + 0.05) * 1.61;
    draw(
      'ray',
      w * sun + d * h * 0.94 + 40 * sin(t * 0.17 + i * 27),
      h * 0.51,
      h * (0.18 + 0.13 * cos(i * 11)),
      h * 1.6,
      -d * 0.61 + 0.09,
      amount,
      high,
      true,
    );
  }
}
export function dustCloud(r, b, scale = 1, speed = 1) {
  const { w, h, draw } = r,
    { time: t, glow } = b;
  const count = Math.floor(
    (r.gl ? (r.quality === 0 ? 170 : 354) : r.quality === 0 ? 90 : 139) *
      Math.min(1.3, Math.max(0.7, w / 1320)),
  );
  for (let i = 0; i < count; i++) {
    const [u, v, q, k, a] = dust[i],
      z = 0.24 + k * k;
    const x = mod(u + (sin(t * 0.28 + v * 88) * 0.012 + 0.006 * t * z - b.x * z * 0.00042)) * (w + 38) - 19;
    const y = mod(v - t * (0.006 + q * q * 0.046) * speed - b.y * z * 0.00064) * (h + 70) - 35;
    const s = (0.64 + 2.6 * k * k) * scale;
    const alpha = (0.2 + 0.67 * a) * (0.72 + 0.28 * sin(u * 62 + t * (1 + q * 3)));
    if (i % 14 === 0) draw('bubble', x, y, s * 3.1, s * 3.1, 0.2 * cos(t + u * 51), alpha * 0.77, 0xbdfffa);
    else if (i % 11 === 0) draw('cloud', x, y, 4.6 * s, 4.6 * s, 0, alpha * 0.28, glow, true);
    else {
      draw('dot', x, y, s, s * 1.28, 0, alpha * 0.9, i % 7 === 0 ? 0xffd996 : 0xb8fffb, true);
      if (i % 5 === 0) draw('light', x, y, 9 * s, 9 * s, 0, alpha * 0.55, i % 7 === 0 ? 0xffba57 : glow, true);
    }
  }
}
export function shoals(r, b, hero = false) {
  const { w, h, draw } = r,
    { time: t } = b;
  const k = hero ? 1 : 0.66;
  for (let i = 0; i < (hero ? 4 : 6); i++) {
    const sign = i % 2 === 0 ? 1 : -1,
      width = (0.29 + ((0.17 * i) % 0.56)) * h * k,
      phase = mod(i * 0.323 + 0.39 - 0.018 * t * sign - b.x * 0.000167);
    const x = phase * (w + width) - width * 0.5;
    const y =
      (hero ? [0.206, 0.55, 0.72, 0.28][i] : mod(0.26 * i - b.y * 0.00026)) * h + sin(phase * 8 + i * 3) * 47;
    r.bend('shoal', x, y, sign * width, width * 0.397, -0.12, 0.52 - 0.053 * i, 39, 4.8, t * 0.87 + i);
  }
  for (let i = 0; i < 13; i++) {
    const [u, v, m, n] = dust[i];
    const k = i % 2 === 0 ? 1 : -1,
      x = mod(0.76 + u * 0.16 - k * t * 0.044 - b.x * 0.00046) * (w + 143) - 72;
    const y =
      (hero ? 0.66 + (v - 0.5) * 0.11 : mod(0.31 + v * 0.49 - b.y * 0.00044)) * h +
      28 * sin(x * 0.006 + t * 0.57);
    const size = ((13 + 19 * n) * Math.min(w, h)) / 860;
    draw(
      'fish',
      x,
      y,
      size * k * (0.81 + 0.16 * sin(t * 9 + m * 8)),
      size * 0.56,
      k * 0.14 * cos(x * 0.006 + t * 0.52),
      hero ? 0.92 : 0.46,
    );
  }
}
function scenery(r, b, hero = false) {
  const { w, h, draw } = r,
    { x, y, time: t, zone, depth, glow } = b;
  const dx = -x * 0.09,
    dy = -y * 0.085;
  const a = 0.47 + 0.12 * (1 - depth);
  const unit = Math.max(w * 0.6, h * 0.82),
    reps = Math.ceil(w / unit) + 2;
  for (let j = 0; j < reps; j++) {
    const cx = (j - 1) * unit + unit * 0.34 + (dx % unit);
    draw('city', cx, h * 0.67 + dy + Math.sin(j * 4) * 61, unit * 1.23, unit * 0.765, 0, zone === 3 ? 0.77 : a);
  }
  const px = hero ? w * 0.58 : w * 0.5 + dx * 0.74;
  const py = hero ? h * 0.84 : h * 0.77 + dy * 1.64;
  draw('light', px, py, 1.3 * h, h, 0, 0.24, glow, true);
  if (hero || zone === 5) draw('arch', px, py, 0.59 * h, 0.72 * h, -0.09, hero ? 0.38 : 0.31);
  else {
    const size = Math.min(h * (r.gl ? 0.95 : 0.82), w * 1.13);
    const cx = w * 0.54 + dx * 1.19;
    const cy = h * 0.64 + dy * 0.82;
    draw('light', cx, cy - size * 0.17, size * 1.4, size, 0, 0.32, glow, true);
    draw('landmark' + zone, cx, cy, size, size, 0, r.gl ? 0.49 : 0.38);
  }
  if (!hero && zone === 1) {
    for (let i = 0; i < 6; i++)
      draw('fan2', i * w * 0.29 + dx * 1.5, h * 0.78 + dy, h * 0.45, h * 0.38, 0.1 * i, 0.25);
  }
  if (!hero && zone === 4) {
    for (let i = 0; i < 6; i++)
      draw('light', i * w * 0.28 + dx * 1.28, h + dy * 0.3, h * 0.75, h * 1.17, 0, 0.52, 0xff7931, true);
  }
  for (let j = 0; j < reps; j++) {
    const cx = (j - 1) * unit + unit * 0.31 + ((dx * 2.7) % unit);
    draw('bank', cx, h * 0.954 + dy * 0.75 + Math.sin(j * 4) * 56, unit * 1.29, unit * 0.66, 0, 0.68);
  }
  const shade = hero ? 0.03 : 0.26 + depth * 0.28;
  draw('px', w / 2, h / 2, w, h, 0, shade, b.low);
}
function stems(r, b, hero) {
  const { w, h, draw } = r,
    { time: t } = b;
  for (const side of [-1, 1]) {
    const right = side > 0;
    const root = right ? w : 0;
    for (let i = 0; i < 4; i++) {
      const len = h * (0.55 + 0.45 * cos(i * 0.66 + 1.23)) + h * 0.3;
      const theta = -side * (0.14 + 0.15 * sin(t * 0.24 + i) + i * 0.09);
      r.bend(
        'kelp' + (i % 2),
        root - side * h * (0.098 * i - 0.06),
        h - len * 0.5 + 73,
        len * 0.45,
        len,
        theta,
        0.46,
        83,
        4.3,
        t * 0.7 + i,
        true,
        0x68a1bc,
      );
    }
    const ww = Math.min(w * 0.61, h * 0.8);
    const x = root - side * ww * 0.41;
    const y = h + ww * (right ? -0.19 : -0.13);
    r.bend('garden' + Number(right), x, y, ww * -side, ww * 0.906, 0, 1, 16, 5.2, t * 0.5 + side, true);
    for (let i = 0; i < 4; i++) {
      const len = ww * (0.44 + 0.16 * sin(i * 7.9));
      const dx = root - side * ww * (0.2 + i * 0.14);
      r.bend(
        'kelp' + (i % 3),
        dx,
        h - len * 0.24 + len * i * 0.063,
        len * 0.55,
        len,
        -side * (i * 0.15 + 0.12),
        0.9,
        len * 0.142,
        4,
        t * 0.54 + i,
        true,
        0x224572,
      );
    }
  }
}
export function backdrop(r, b, hero = false) {
  if (!r.gl && r.quality < 2) {
    r.view();
    r.impl.cached(r.w, r.h, b, hero, (plate) => {
      scenery(r, plate, hero);
      rays(r, plate);
    });
  } else {
    r.start(b);
    scenery(r, b, hero);
    rays(r, b);
  }
  shoals(r, b, hero);
}
export function haze(r, b) {
  const { w, h, draw } = r;
  if (!r.gl || r.quality === 0) {
    draw('edge', w * 0.5, h * 0.5, w, h, 0, 0.88);
    if (r.gl)
      for (let y = 192; y < h + 192; y += 384)
        for (let x = 192; x < w + 192; x += 384) draw('grain', x, y, 384, 384, 0, 0.33);
  }
  r.finish(b);
}
export function lamp(r, x, y, size, dir, angle, intensity = 1) {
  const a = angle * dir,
    dx = Math.cos(a) * dir,
    dy = Math.sin(a) * dir;
  const sx = x + size * 0.418 * dx,
    sy = y + size * (0.025 + 0.418 * dy);
  r.draw(
    'beam',
    sx + dx * size * 1.25,
    sy + dy * size * 1.25,
    dir * size * 2.56,
    size * 0.88,
    a,
    intensity * 0.43,
    0xffe6a8,
    true,
  );
  r.draw('light', sx, sy, size * 0.81, size * 0.81, 0, intensity * 0.76, 0xffb533, true);
  r.draw('spark', sx, sy, size * 0.12, size * 0.24, 0, intensity * 0.86, 0xfffeec, true);
}
export function foam(r, x, y, size, dir, tilt, t, intensity = 1) {
  const { draw } = r,
    len = 13 + Math.floor(intensity * 14);
  for (let i = 0; i < len; i++) {
    const [q, v, k, l] = dust[i];
    const p = mod(t * (0.37 + k * 0.32) + q * 8);
    const ax = x - dir * size * (0.48 + p * (0.54 + 0.64 * l) * intensity);
    const ay = y - size * 0.52 * sin(tilt) + size * ((v - 0.5) * (0.08 + p * 0.48) - p * p * 0.34);
    const sz = size * (0.014 + 0.052 * l) * (0.5 + p);
    draw(i % 4 === 0 ? 'dot' : 'bubble', ax, ay, sz, sz, 0.04, (1 - p) * (0.39 + k * 0.56), 0xbffffd, true);
  }
}
export function sparkle(r, x, y, size, t, warm = true) {
  const s = size * (0.82 + 0.13 * sin(t * 2.36));
  r.draw('light', x, y, 4.7 * s, 4.7 * s, 0, 0.69, warm ? 0xff932d : 0x26fdf7, true);
  r.draw('light', x, y, 1.96 * s, 1.96 * s, 0, 0.82, warm ? 0xffc34e : 0x55ffdb, true);
  for (let i = 0; i < 9; i++) {
    const [a, b] = dust[i];
    const theta = a * TAU + t * 0.4;
    const xx = x + cos(theta) * size * (0.66 + b * 0.69),
      yy = y + sin(theta) * size * (0.71 + a * 0.47);
    const R = s * (0.088 + 0.087 * sin(t * 1.8 + i));
    r.draw('spark', xx, yy, R, R * 1.5, 0.18, 0.89, warm ? 0xffda73 : 0x76fff9, true);
  }
}

export function paintIntro(r, t, { paint = 0, mode = 'menu', px = 0, py = 0, reduce = false, focus = 0 } = {}) {
  const { w, h } = r,
    portrait = w / h < 0.94;
  const live = reduce ? t * 0.23 : t;
  const isWin = mode === 'win';
  const b = ocean(
    0,
    live,
    120 * px + 91 * sin(live * 0.23),
    70 * py,
    mode === 'loss' ? 0.69 : 0.062,
    portrait ? 0.57 : 0.665,
    reduce,
  );
  backdrop(r, b, true);
  const horizon = portrait ? h * 0.133 : h * 0.366;
  const whaleW = portrait ? Math.min(w * 1.09, h * 0.55) : Math.min(w * 0.74, h * 1.15);
  const whaleX = portrait ? w * 0.29 : w * 0.521;
  const posX = whaleX + px * 11 + 12 * sin(live * 0.285);
  const posY = horizon + 10 * py + Math.cos(live * 0.57) * 9;
  if (!portrait) r.draw('cloud', w * 0.21, h * 0.44, w * 1.16, h * 1.8, 0, 0.83, 0x031a37);
  else r.draw('cloud', w * 0.44, h * 0.63, w * 2.5, h * 1.16, 0, 0.82, 0x031b37);
  showWhale(r, posX, posY, whaleW, live, 1 - 0.74 * focus, (portrait ? 0.06 : -0.14) + 0.04 * sin(live * 0.37));
  const base = portrait ? Math.min(w * 0.214, h * 0.12) : Math.min(w * 0.135, h * 0.23);
  const sw = mix(base, portrait ? w * 0.47 : Math.min(370, w * 0.254), focus);
  const sx =
    mix(w * (portrait ? 0.207 : 0.539), w * (portrait ? 0.5 : 0.709), focus) +
    sw * (0.05 * sin(live * 0.53) + px * 0.07);
  const sy =
    mix(
      portrait ? Math.min(h * 0.133 + w * 0.288, h * 0.286) : h * 0.639,
      h * (portrait ? 0.186 : 0.48),
      focus,
    ) +
    sw * (0.055 * sin(live * 0.91) + py * 0.033);
  const ang = mix(-0.29, -0.06, focus) + 0.058 * sin(live * 0.86);
  const size = base * 0.284;
  for (let i = 0; i < (isWin ? 15 : 1); i++) {
    const x = i
      ? w * mod(0.054 + i * 0.128 + sin(i + live * 0.39) * 0.06)
      : mix(w * (portrait ? 0.419 : 0.644), sx + sw * 0.72, focus) + 0.25 * size * cos(live);
    const y = i
      ? mod(0.07 + 0.45 * i - live * 0.093) * h
      : mix(portrait ? Math.min(h * 0.133 + w * 0.238, h * 0.26) : h * 0.532, sy - 0.25 * sw, focus) +
        size * 0.24 * sin(2.31 + live * 0.84);
    const s = i ? size * (0.62 + 0.54 * cos(i * 55)) : size * (1 - focus);
    if (s > 2) {
      sparkle(r, x, y, s, live + i);
      drawStar(r.draw, x, y, s, live + i);
    }
  }
  foam(r, sx, sy, sw, 1, ang, live, 0.63);
  lamp(r, sx, sy, sw, 1, ang, 0.76);
  drawSub(r.draw, sx, sy, sw, live, { paint, tilt: ang, thrust: 0.2 });
  stems(r, b, true);
  dustCloud(r, b, Math.min(1.25, Math.max(0.84, h / 790)), 0.86);
  haze(r, b);
}
