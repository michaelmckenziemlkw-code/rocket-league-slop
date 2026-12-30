import { path, oval, dot, grad, clip } from './actors/paint.js';
import { random } from '../../shared/math.js';

export function pose(c, x, y, angle, sx, sy, paint) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(sx, sy);
  paint();
  c.restore();
}

export function sides(c, cx, paint) {
  for (const sign of [-1, 1]) pose(c, cx, 0, 0, sign, 1, () => paint(sign));
}

export function star(c, x, y, r, fill, points = 8, depth = 0.31, angle = 0) {
  const shape = new Path2D();
  for (let i = 0; i < points * 2; i++) {
    const a = angle + (i * Math.PI) / points;
    const k = r * (i % 2 ? depth : i % 4 === 2 ? 0.76 : 1);
    shape.lineTo(x + k * Math.cos(a), y + k * Math.sin(a));
  }
  shape.closePath();
  path(c, shape, fill);
}

export function line(c, d, color, weight) {
  return path(c, d, null, color, weight);
}

export function split(c, x, y, angle, length, seed, lit = false) {
  const rng = random(seed);
  const scar = new Path2D();
  const r = length / 9;
  for (let i = 0; i < 9; i++) {
    const u = x + Math.cos(angle) * r * rng(0.61, 1.3) + rng(-0.42, 0.42) * r;
    const v = y + Math.sin(angle) * r * rng(0.61, 1.3) + rng(-0.42, 0.42) * r;
    scar.moveTo(x, y);
    scar.lineTo(u, v);
    if (i === 2 || i === 5)
      scar.lineTo(u + Math.cos(angle - 0.78) * r * 1.7, v + Math.sin(angle - 0.78) * r * 1.7);
    x = u;
    y = v;
  }
  c.save();
  c.translate(1, 1.8);
  line(c, scar, lit ? '#ff8424a2' : '#effff55a', lit ? 6.5 : 2);
  c.translate(-1, -1.8);
  line(c, scar, lit ? '#ffb058' : '#031224b6', lit ? 2 : 1.8);
  c.restore();
}

// Pitting, hatching and a few much larger colour losses stay in the local
// coordinate system of each piece of relief.
export function weather(c, d, x, y, w, h, seed = 8, count = 260) {
  const rng = random(seed);
  clip(c, d, () => {
    for (let i = 0; i < count; i++) {
      const u = x + w * rng(),
        v = y + h * rng();
      const long = rng() ** 4 * 19 + 1;
      const tone = i % 3 ? '#07182c47' : '#ffefc844';
      if (i % 4) {
        line(c, 'M' + u + ' ' + v + 'l' + long + ' ' + -long * 0.18, tone, rng(0.4, 2));
      } else {
        const r = long * 0.37;
        oval(c, u, v + 0.4 * r, r, r * 0.75, '#e1fff02e');
        oval(c, u, v, r, r * 0.76, '#04122369');
      }
    }
    for (let i = 0; i < 9; i++) {
      const u = x + w * rng(),
        v = y + h * rng();
      const z = 8 + rng() * 27;
      pose(c, u, v, rng(-0.32, 0.32), z, z, () => {
        path(c, 'M0 0L.26 .04L.58 -.27L1 -.19L1.05 .5L.64 .42L.24 .5L-.08 .34Z', '#100d3421');
        line(c, 'M.05 .33L.32 .42L.64 .36', '#ceffe121', 0.06);
      });
    }
  });
}

// Anchored growth on ledges, with finer and fainter fronds at depth.
export function silk(c, x, y, w, len, seed, dark, high, n = 20) {
  const r = random(seed);
  for (let i = 0; i < n; i++) {
    const d = r(-0.48, 0.5) * w;
    const h = r(0.31, 1.14) * len;
    const l = r(1, 4.7);
    const bend = r(-14, 12);
    const u = x + d,
      v = y + r(-2, 4);
    const p = new Path2D();
    p.moveTo(u - l, v);
    p.bezierCurveTo(u - l * 1.4 + bend, v + h * 0.52, u - 4 - bend, v + h * 0.79, u + bend * 0.42, v + h);
    p.bezierCurveTo(u + 6 - bend, v + h * 0.86, u + l + bend, v + h * 0.37, u + l, v + 1);
    p.closePath();
    path(c, p, grad(c, u, v, u, v + h, dark, high, high + '31'));
    if (i % 5 === 0) dot(c, u + bend * 0.42, v + h, r(1, 2.4), high);
  }
}

export function fronds(c, x, y, h, slope, dark, mid, high, seed, n = 9) {
  const r = random(seed);
  for (let i = 0; i < n; i++) {
    const l = h * r(0.35, 1.11);
    const b = r(-0.23, 0.32) * l;
    const w = l * r(0.075, 0.2);
    pose(c, x + r(-9, 9), y + r(-5, 3), slope + r(-0.71, 0.71), 1, 1, () => {
      const leaf = new Path2D();
      leaf.moveTo(0, 0);
      leaf.bezierCurveTo(-w, -l * 0.28, b - w, -l * 0.62, b, -l);
      leaf.bezierCurveTo(b + w, -l * 0.6, w, -l * 0.24, 0, 0);
      path(c, leaf, grad(c, 0, 0, b, -l, dark, mid, i % 2 ? mid : high));
      line(c, 'M0 0Q' + 0.16 * b + ' ' + -0.54 * l + ' ' + b + ' ' + -l, high + '7b', r(0.7, 1.9));
      if (i % 4 === 0) dot(c, b, -l, w * 0.33, high);
    });
  }
}

export function fringe(c, x, y, w, seed, base, high, height = 8) {
  const r = random(seed);
  for (let i = 0; i < w * 0.92; i++) {
    const u = x + w * r(),
      v = y + Math.sin(i * 1.77) * 2;
    const radius = r(0.92, height);
    oval(c, u, v, radius, radius * r(0.31, 0.9), base);
    if (i % 3 === 0) oval(c, u, v - radius * 0.42, radius * 0.7, radius * 0.28, high + 'b8');
  }
}

// A few shards of masonry at the foot of the ruins fade into the sea.
export function plinth(c, y, dark, mid, high, seed = 814) {
  const r = random(seed);
  for (let i = 0; i < 31; i++) {
    const x = 25 + i * 19 + r(-5, 5);
    const h = y + r(-16, 37) + Math.abs(x - 307) * 0.26;
    const w = r(17, 52),
      k = r(-9, 6);
    path(
      c,
      `M${x} ${h}l${w * 0.43} ${k - 5} ${w * 0.54} 8 8 19 -4 13 14 29v139h${-w - 19}Z`,
      grad(c, x, h, x + w, h + 77, mid, dark),
    );
    path(c, `M${x} ${h}l${w * 0.43} ${k - 5} ${w * 0.54} 8 -13 1 -21 44 3 -32Z`, high + '6d');
    if (i % 4 === 0) fronds(c, x + 3, h, 41, r(-0.65, 0.65), dark, mid, high, i + seed, 6);
  }
}

export function finish(c, seed) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const r = random(seed);
  // Marbled layers with a small amount of paper tooth for the largest screen.
  for (let i = 0; i < 180; i++) {
    const x = r(0, 640),
      y = r(0, 640);
    const rx = r(5, 38),
      ry = r(4, 21);
    oval(c, x, y, rx, ry, i % 2 ? '#01142912' : '#ecfff40e', null, 0, -0.35);
  }
  for (let i = 0; i < 24500; i++) {
    const x = r(0, 640),
      y = r(0, 640),
      w = r(0.7, 2.8);
    c.fillStyle = i % 2 ? '#e1ffff26' : '#070a1d2e';
    c.fillRect(x, y, w, 1.3);
  }
  c.fillStyle = grad(c, 0, 322, 0, 640, '#04113100', '#00113524', '#071434af');
  c.fillRect(0, 322, 640, 318);
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = grad(
    c,
    0,
    1.5,
    0,
    638.5,
    '#ffffff00',
    [0.024, '#fff'],
    [0.76, '#fff'],
    [0.91, '#ffffff80'],
    '#ffffff00',
  );
  c.fillRect(0, 0, 640, 640);
  c.fillStyle = grad(c, 1.5, 0, 638.5, 0, '#ffffff00', [0.058, '#fff'], [0.942, '#fff'], '#ffffff00');
  c.fillRect(0, 0, 640, 640);
  c.restore();
}
