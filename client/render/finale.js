import { drawCalf } from '../art/calf.js';
import { showWhale } from '../art/whale.js';
import { drawStar } from '../art/actors/index.js';
import { random, clamp, mix } from '../../shared/math.js';
import { ocean, haze, sparkle } from './sea.js';

const rng = random(91387);
const flecks = Array.from({ length: 154 }, () => [rng(), rng(), rng(), rng()]);
const { cos, sin } = Math;
const smooth = (t) => t * t * (3 - 2 * t);
const unit = (v) => clamp(v, 0, 1);
// The keeper's old sky map. The last fork makes the two flukes.
const sketch = [
  [0, 0],
  [0.09, -0.17],
  [0.24, -0.26],
  [0.4, -0.23],
  [0.56, -0.1],
  [0.74, -0.04],
  [0.85, -0.13],
  [0.93, -0.33],
  [1, -0.28],
  [0.98, -0.12],
  [0.88, -0.02],
  [0.99, 0.04],
  [1, 0.2],
  [0.86, 0.13],
  [0.8, 0.03],
  [0.66, 0.08],
  [0.48, 0.13],
  [0.34, 0.33],
  [0.27, 0.31],
  [0.29, 0.15],
  [0.16, 0.13],
  [0.04, 0.08],
  [0, 0],
];

function homecoming(r, t, age, total, origin, scale, portrait) {
  const { w, h, draw } = r;
  const beamW = Math.min(w * 0.454, h * 0.582);
  const anchor = { x: w * (portrait ? 0.068 : 0.186), y: h * (portrait ? 0.204 : 0.206) };
  const count = clamp(total, sketch.length, 110);
  let prev;
  for (let i = 0; i < count; i++) {
    const [u, v, q, b] = flecks[i],
      mapped = i < sketch.length;
    const [mx, my] = mapped ? sketch[i] : [0, 0];
    const destX = mapped ? anchor.x + beamW * mx : w * (0.018 + u * 0.96);
    const destY = mapped ? anchor.y + beamW * my * 0.81 : h * (0.04 + v * v * 0.52);
    const k = unit((age - (mapped ? i * 0.042 : b * 1.14) - 0.08) / (1.11 + 0.97 * q));
    if (!k) continue;
    const ease = 1 - (1 - k) ** 2;
    const ribbon = 4 * ease * (1 - ease);
    const x = mix(origin.x, destX, ease) + ribbon * (u - 0.48) * 0.24 * scale;
    const y = mix(origin.y, destY, ease) - ribbon * (0.057 + v * 0.148) * scale;
    const s = scale * (mapped ? 0.016 : 0.009) * (0.63 + 0.65 * q) * (0.95 + 0.22 * sin(t * 2.7 + q * 67));
    const white = i % 4 ? 0xffefb8 : 0xaefbff;
    const a = (0.77 + 0.22 * sin(i + 1.6 * t)) * unit(7 * k);
    if (mapped) {
      if (prev && k > 0.77)
        r.line(
          prev,
          { x, y },
          Math.max(0.7, scale * 0.00145),
          0xffecbf,
          0.47 * smooth((k - 0.77) / 0.23),
          true,
        );
      prev = { x, y };
    }
    draw('light', x, y, s * 6, s * 6, 0, a * 0.61, white, true);
    draw('spark', x, y, s * 1.35, s * 1.68, 0.12, a, white, true);
    if (k < 0.94 && (i % 7 === 1 || (k < 0.6 && i % 4 === 0))) {
      const size = s * (1 + 3 * sin(Math.PI * k));
      drawStar(draw, x, y, size, t + i);
    }
  }
}
export function paintFinale(r, elapsed, total, still, rescued = false) {
  const { w, h, draw } = r;
  const portrait = w / h < 0.98,
    scale = Math.min(h, w * 1.37);
  const age = still ? 8 : Math.max(0, elapsed);
  const t = still ? 0 : elapsed;
  const b = ocean(1, t, 0, 0, 0, 0.756, true);
  const horizon = h * (portrait ? 0.692 : 0.73),
    tw = Math.max(w, horizon * 2.077);
  r.start(b);
  draw('twilight', w * 0.5, horizon * 0.5, tw + 2, horizon + 2);
  const moonX = w * (portrait ? 0.787 : 0.802),
    moonY = h * (portrait ? 0.307 : 0.332);
  const size = scale * (portrait ? 0.266 : 0.32);
  draw('light', moonX, moonY, size * 3.4, size * 3.4, 0, 0.61, 0xffc690, true);
  draw('light', moonX, moonY, size * 1.68, size * 1.68, 0, 0.75, 0xffecab, true);
  draw('moon', moonX, moonY, size, size);
  // A high, rising arc. The silhouette stays against the warm limb of the moon.
  const dist = Math.min(w * (portrait ? 0.819 : 0.527), h * 0.817);
  const pass = 1 - (1 - unit(age / 4.75)) ** 2.3;
  const dx = w * (portrait ? 0.13 : 0.422) + dist * (0.61 * (1 - pass) + 0.021 * cos(t * 0.46));
  const dy = h * (portrait ? 0.402 : 0.377) + scale * (0.29 * (1 - pass) + 0.02 * sin(t * 0.71));
  const tilt = 0.197 + sin(t * 0.72) * 0.052 + 0.25 * (1 - pass);
  draw('light', dx + dist * 0.23, dy, dist * 1.34, dist * 0.72, 0.15, 0.37, 0x55fffc, true);
  showWhale(r, dx, dy, dist, t, 1, tilt);
  if (rescued) {
    const leap = unit((age - 0.65) / 3.3);
    const x = dx + dist * (0.685 + 0.3 * (1 - leap) ** 2 + 0.021 * cos(t * 1.5));
    const y = dy + dist * (-0.136 + 0.021 * sin(t * 1.9) + 0.417 * (1 - leap) ** 2);
    const n = dist * 0.27;
    draw('light', x, y, n * 1.88, n * 1.37, 0, 0.4, 0xffbf89, true);
    drawCalf(r, x, y, n, t, { facing: -1, tilt: -0.14 - 0.27 * (1 - leap), mood: 'happy', reduced: still });
  }
  const waveH = h - horizon + 2;
  draw('tide', w * 0.5, horizon + waveH * 0.5 - 1, w + 2, waveH);
  draw('light', moonX, horizon + waveH * 0.34, size * 1.27, waveH * 2.52, 0, 0.43, 0xffb98a, true);
  for (let i = 0; i < (r.gl ? 154 : 84); i++) {
    const [u, v, z, q] = flecks[i];
    const y = horizon + v * v * waveH;
    const x = moonX + size * ((u - 0.5) * (0.48 + v * 1.04) + 0.06 * cos(t * 1.37 + i));
    const width = (0.021 + z * z * 0.22) * size;
    const a = (0.15 + 0.67 * (1 - Math.abs(u - 0.5) * 1.8)) * (0.64 + 0.35 * cos(t * (1 + 2.6 * q) + i * 43));
    draw('dot', x, y, width, Math.max(1, size * 0.018 * (0.31 + v)), 0, a, i % 4 ? 0xffeda0 : 0xff9a5c, true);
  }
  // Backlit spray where the creature breaks the surface.
  const spray = unit(1.3 - age / 2.39);
  if (spray > 0) {
    for (let i = 0; i < 75; i++) {
      const [u, v, z, q] = flecks[i],
        a = unit((age - 0.19 - u * 1.14) * (0.49 + v));
      if (a <= 0 || a >= 1) continue;
      const x = w * (0.95 - u * 0.25) + scale * (0.44 * q - 0.21) * a;
      const y = horizon + 10 - scale * (0.095 + z * 0.44) * 4 * a * (1 - a);
      const n = (1 - a * 0.489) * scale * (0.0025 + v * 0.0061);
      draw('dot', x, y, n, n * 1.5, 0, spray * 0.8, i % 3 ? 0xffe6be : 0xb6ffff, true);
      if (i % 3 === 0) draw('light', x, y, n * 13, n * 13, 0, spray * 0.69, 0xffd987, true);
    }
    draw('light', w * 0.84, horizon, w * 0.52, scale * 0.33, 0, spray * 0.66, 0xffefd7, true);
  }
  const capeW = Math.min(h * 0.869, w * (portrait ? 0.83 : 0.497)),
    capeH = (capeW * 480) / 755;
  const foot = horizon + scale * 0.063;
  const lamp = { x: (capeW * 196) / 755, y: foot - (capeH * 409) / 480 };
  draw('cape', capeW * 0.5, foot + capeH * 0.22, capeW, -capeH * 0.44, 0, 0.44);
  draw('cape', capeW * 0.5, foot - capeH * 0.5, capeW, capeH);
  // Catch warm reflections from the windows just beyond the quay.
  for (let i = 0; i < 55; i++) {
    const [u, v, z, q] = flecks[i];
    const x = capeW * (0.55 + 0.32 * u + 0.021 * cos(t * 1.62 + 44 * q));
    const y = foot + scale * v * v * 0.168;
    draw(
      'dot',
      x,
      y,
      scale * (0.008 + z * 0.039),
      scale * (0.0017 + 0.0031 * v),
      0,
      (0.59 - v * 0.48) * (0.72 + 0.27 * cos(t * 1.7 + i)),
      0xffca8b,
      true,
    );
  }
  const turn = 0.108 + 0.1 * sin(t * 0.66);
  draw(
    'ray',
    lamp.x + capeW * 0.54 * cos(turn),
    lamp.y - capeW * 0.54 * sin(turn),
    scale * 0.232,
    capeW * 1.08,
    -Math.PI / 2 - turn,
    0.56,
    0xffd792,
    true,
  );
  sparkle(r, lamp.x, lamp.y, capeW * 0.118, t);
  homecoming(r, t, age, total, lamp, scale, portrait);
  draw('cloud', w * 0.5, h * 0.986, 1.91 * w, h * 0.47, 0, 0.86, 0x071637);
  haze(r, b);
}
