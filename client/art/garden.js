import { TAU, random, clamp } from '../../shared/math.js';
import { path, oval, dot, grad, glow, clip } from './actors/paint.js';
import { make } from './optics.js';

function leaf(c, x, y, angle, l, w, base, lit, vein, bend = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const shape = new Path2D();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-w * 0.86, -l * 0.34, bend - w, -l * 0.72, bend, -l);
  shape.bezierCurveTo(bend + 0.84 * w, -l * 0.72, w, -l * 0.36, 0, 0);
  c.fillStyle = grad(c, 0, 0, bend, -l, base, lit);
  c.fill(shape);
  if (vein) {
    path(c, `M0 0 Q0 ${-l * 0.52} ${bend} ${-l} Q${bend - w} ${-0.64 * l} 0 0`, vein);
  }
  c.restore();
}
const greens = [
  ['#031839', '#06877d', '#54e2ae', '#0c545b'],
  ['#021831', '#135890', '#67dbe5', '#125477'],
  ['#150f38', '#713765', '#fa8576', '#ae4462'],
  ['#051936', '#5c8391', '#baeee2', '#426090'],
  ['#051831', '#0a445e', '#2187a1', '#073252'],
];
function frond(c, r, x, y, h, slope, tone = 0, stems = 13) {
  const [base, main, high, border] = greens[tone],
    k = h / 300;
  c.save();
  c.translate(x, y);
  c.rotate(slope);
  c.scale(k, k);
  const phase = r(0, TAU);
  const point = (t) => Math.sin(t * 5 + phase) * 21 * t;
  const body = new Path2D();
  body.moveTo(0, 0);
  for (let i = 1; i <= 27; i++) body.lineTo(point(i / 27), (-300 * i) / 27);
  c.strokeStyle = grad(c, 0, 0, 0, -300, base, border, main);
  c.lineWidth = 4;
  c.stroke(body);
  for (let i = 0; i < stems; i++) {
    const t = (i / stems) * 0.8 + 0.17;
    const q = point(t),
      side = i % 2 ? -1 : 1;
    const len = r(54, 130) * (1.28 - 0.78 * t);
    const angle = side * (r(0.52, 1.05) + 0.26 - t * 0.47);
    const tip = i > stems - 4 ? high : main;
    leaf(c, q, -300 * t, angle, len, r(8, 19) * (1.28 - 0.36 * t), base, tip, '#bfffff24', r(-27, 27));
    if (i % 3 === 0) dot(c, q, -300 * t, 3, high);
  }
  leaf(c, point(1), -300, 0.1, r(27, 61), 8, border, high, '#bfffff24', 9);
  c.restore();
}
function rosette(c, r, x, y, diam, tone = 0) {
  const [base, main, high] = greens[tone];
  for (let i = 0; i < 11; i++) {
    const theta = (i - 5) * 0.24 + r(-0.15, 0.15);
    const h = diam * r(0.36, 0.88) * (1 - 0.18 * Math.abs(theta));
    leaf(
      c,
      x + r(-0.13, 0.13) * diam,
      y,
      theta,
      h,
      h * r(0.11, 0.34),
      base,
      i % 4 === 0 ? high : main,
      '#cfffff25',
      h * r(-0.35, 0.35),
    );
  }
}
// Sea fans grow in a plane. Forks keep most of their parent's heading.
function coral(c, r, x, y, h, bias, palette = 0, levels = 5) {
  const colors = [
    ['#552448', '#b53e65', '#ec666b', '#fe9060', '#ffd17a', '#ffedb3'],
    ['#152257', '#165a89', '#148bb4', '#36c6c5', '#a7ffeb', '#fffcc1'],
    ['#220e39', '#512060', '#a53677', '#eb5c99', '#ffaea3', '#ffe8d0'],
    ['#102041', '#0b3b58', '#095370', '#087187', '#0a7584', '#44b2a1'],
  ][palette];
  const run = (x, y, a, l, weight, level) => {
    const nx = x + Math.sin(a) * l,
      ny = y - Math.cos(a) * l;
    const mid = 0.5 * (x + nx) + r(-0.17, 0.17) * l;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mid, 0.5 * (y + ny), nx, ny);
    const col = colors[Math.min(5, level)];
    c.strokeStyle = col;
    c.lineWidth = weight;
    c.stroke();
    if (weight > 2.7) {
      c.strokeStyle = '#fff9b635';
      c.lineWidth = weight * 0.32;
      c.translate(-weight * 0.22, -0.28);
      c.stroke();
      c.translate(weight * 0.22, 0.28);
    }
    if (level === levels || (level > 2 && r() < 0.08)) {
      dot(c, nx, ny, weight * 0.98, colors[5]);
      return;
    }
    run(nx, ny, clamp(a * 0.73 + r(-0.75, -0.16), -1.42, 1.42), l * r(0.59, 0.87), weight * 0.72, level + 1);
    run(nx, ny, clamp(a * 0.77 + r(0.2, 0.82), -1.42, 1.42), l * r(0.6, 0.9), weight * 0.61, level + 1);
    if (level > 1 && r() < 0.51) run(nx, ny, a + r(-0.2, 0.2), l * 0.59, weight * 0.58, level + 1);
  };
  for (let i = -1; i <= 1; i++) run(x, y, bias + i * 0.46, r(0.21, 0.35) * h, h * 0.055, 0);
}
function anemone(c, r, x, y, h, palette = 0) {
  for (let i = 0; i < 8; i++) {
    const k = r(0.4, 1.06) * h,
      x1 = x + r(-0.45, 0.45) * h,
      top = y - k,
      w = r(0.105, 0.205) * h;
    const g = grad(
      c,
      0,
      y,
      0,
      top,
      '#0e1841',
      palette ? '#8f326e' : '#167275',
      palette ? '#ff9572' : '#44dbce',
    );
    path(
      c,
      `M${x - h * 0.09} ${y}Q${x1 - w * 0.5} ${top + k * 0.59} ${x1 - w} ${top}L${x1 + w} ${top} Q${x1 + w * 0.4} ${top + k * 0.72} ${x + h * 0.09} ${y}Z`,
      g,
    );
    oval(c, x1, top, w, w * 0.43, '#15133e', palette ? '#ffd27c' : '#87ffe4', h * 0.047);
  }
}
function fungi(c, r, x, y, h, mode = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(r(-0.38, 0.38));
  c.scale(h / 60, h / 60);
  path(c, 'M-2 0 Q4 -18 -3 -48L3 -48 Q0 -33 5 0Z', grad(c, 0, 0, 0, -55, '#043757', '#72e9d1'));
  const a = mode ? '#ffca65' : '#65ffdb';
  glow(c, 0, -51, 38, a, 0.44);
  path(
    c,
    'M-19 -41 Q-16 -60 0 -60Q16 -60 19 -41 Q4 -37 -19 -41Z',
    grad(c, 0, -60, 0, -38, a, mode ? '#f27356' : '#2281aa', '#0c245d'),
    a,
    1.1,
  );
  oval(c, 0, -41, 18.3, 3.8, mode ? '#fff5b9' : '#b0fff7');
  for (let i = 0; i < 3; i++) dot(c, r(-10, 10), r(-55, -45), r(0.97, 2.4), '#ffffc6');
  c.restore();
}
function terrace(c, r, x, y, w, h, tone = 0) {
  const l = x - w * 0.5,
    u = x + w * 0.5;
  const points = [
    [l, y + 21],
    [l + w * 0.12, y],
    [l + w * 0.59, y - r(0, 17)],
    [u, y + 17],
    [u - r(1, 13), y + h * 0.64],
    [x, y + h],
    [l + w * 0.08, y + h * 0.75],
  ];
  const d = new Path2D();
  for (const [a, b] of points) d.lineTo(a, b);
  d.closePath();
  const base = grad(
    c,
    l,
    y,
    u,
    y + h * 0.65,
    ...[
      ['#205873', '#0c3156', '#091d40', '#04102a'],
      ['#553962', '#1b2854', '#10163c', '#070d27'],
      ['#126377', '#103d61', '#092244', '#030e26'],
    ][tone],
  );
  path(c, d, base, '#030e2a', 2);
  clip(c, d, () => {
    for (let i = 0; i < 7; i++) {
      const x0 = r(l, u),
        ww = r(0.11, 0.37) * w;
      path(
        c,
        `M${x0} ${y - 20}l${ww} 0 -10 ${h * 0.45} -13 7 9 2 -12 ${h * 0.5} -18 15 -2 ${-h * 0.67}Z`,
        i % 2 === 0 ? '#62c0be0d' : '#060d256e',
      );
    }
    path(
      c,
      `M${l - 10} ${y + 24}Q${x} ${y - 8} ${u + 8} ${y + 24} L${u} ${y - 37}L${l - 22} ${y - 30}Z`,
      tone === 1 ? '#c9668378' : '#62dcce64',
    );
    for (let i = 0; i < 58; i++) {
      const a = r(l, u),
        b = r(y, y + h),
        k = r(0.4, 2.4);
      oval(c, a, b, k * 1.6, k, i % 2 ? '#ffffff13' : '#01131f71');
    }
  });
}
function crest(c, r, x, y, scale, tone) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (let i = 0; i < 13; i++) {
    const a = r(-105, 105),
      b = r(-8, 15);
    oval(
      c,
      a,
      b,
      r(9, 24),
      r(9, 22),
      grad(c, a, b - 16, a, b + 22, tone === 1 ? '#bf4964' : '#36b796', '#073450'),
    );
    for (let j = 0; j < 4; j++)
      dot(c, a + r(-8, 8), b - r(3, 14), r(0.5, 2.3), tone === 1 ? '#ffa36eaa' : '#57f4cbaa');
  }
  c.restore();
}
function reef(c, r, w, h, tone, right) {
  const cool = tone === 2 ? 3 : 0;
  for (let i = 0; i < 21; i++) {
    const x = r(-58, w + 83),
      y = h * (0.33 + (0.67 * x) / w) + r(-44, 66);
    frond(c, r, x, y + 64, r(165, 324), r(-0.31, 0.53), 4);
  }
  coral(c, r, 168, h * 0.6, h * 0.46, r(0.15, 0.43), tone === 1 ? 2 : 0, 5);
  coral(c, r, 356, h * 0.76, h * 0.31, 0.31, 1, 5);
  for (let i = 0; i < 12; i++) {
    const x = r(0, w * 0.74),
      y = h * (0.47 + (0.5 * x) / w) + r(-40, 95);
    frond(c, r, x, y, r(146, 316), r(-0.6, 0.68), i % 4 ? cool : 1);
  }
  for (let i = 0; i < 7; i++) {
    const x = i * w * 0.16,
      y = h * (0.43 + 0.092 * i) + r(-28, 18);
    terrace(c, r, x, y, r(149, 385), h - y + 240, tone);
    crest(c, r, x, y, 1, tone);
    rosette(c, r, x - 45, y + 22, r(63, 164), i % 3 === 1 ? 4 : cool);
    if (i % 2 === 0) anemone(c, r, x + 56, y + 20, r(56, 106), i % 4 === 0 ? 1 : 0);
    for (let j = 0; j < 5; j++) fungi(c, r, x + r(-59, 50), y + r(-5, 12), r(11, 49), i % 2);
  }
  coral(c, r, 231, h * 0.886, 179, 0.37, tone === 1 ? 0 : 2, 5);
  for (let i = 0; i < 13; i++) {
    const x = r(-46, w * 0.67);
    rosette(c, r, x, h + r(-6, 82), r(138, 265), 4);
  }
  const shade = grad(c, 0, h * 0.46, 0, h, '#030c2300', '#06152e4f', '#020a1bc9');
  c.fillStyle = shade;
  c.globalCompositeOperation = 'source-atop';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'source-over';
}
function shelf(c, r, i) {
  const tone = i % 3,
    idx = i % 4;
  c.save();
  c.translate(300, 256);
  if (idx === 0 || idx === 2) coral(c, r, r(-135, 122), -60, r(69, 135), r(-0.36, 0.41), idx === 0 ? 0 : 1, 4);
  for (let j = 0; j < 4; j++) frond(c, r, r(-178, 194), -56, r(55, 139), r(-0.5, 0.4), 4, 9);
  if (i === 3 || i === 6) {
    for (let j = 0; j < 3; j++) {
      const x = -55 + j * 46,
        y = -142 - r(6, 64);
      path(
        c,
        `M${x - 13} -27 V${y} l12 6 14 -5 V-27Z`,
        grad(c, x - 13, y, x + 12, y, '#39798b', '#274756', '#0a264e'),
      );
      path(c, `M${x - 11} ${y + 7}l7 3V-51H${x - 11}Z`, '#73acb1a2');
      path(c, `M${x - 10} ${y + 18}l23 -2M${x - 10} ${y + 55}l23 -6`, null, '#10344a', 3);
    }
  }
  const d = new Path2D();
  for (let j = 0; j < 56; j++) {
    const a = (j * TAU) / 56,
      s = r(0.93, 1.054);
    d.lineTo(265 * Math.cos(a) * s, 124 * Math.sin(a) * s);
  }
  d.closePath();
  c.shadowColor = '#030924ab';
  c.shadowBlur = 15;
  c.shadowOffsetY = 14;
  path(c, d, grad(c, 0, -134, 0, 136, '#3ea6a2', '#0c3f59', '#081d3e', '#040c27'), inkstone, 4);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.shadowColor = 'transparent';
  clip(c, d, () => {
    for (let j = 0; j < 25; j++) terrace(c, r, r(-250, 250), r(-131, 84), r(100, 270), r(51, 156), tone);
    path(c, d, grad(c, 0, -112, 0, 114, '#04aa9700', '#05102c78', '#030e24ed'));
    path(c, d, null, grad(c, 0, -140, 0, 120, '#65e1be', '#5186a553', '#09112a', '#1b6685'), 8);
    for (let j = 0; j < 23; j++) {
      const x = r(-210, 210),
        y = r(-76, 96),
        n = r(10, 32);
      path(c, `M${x} ${y}l${n} -9 -6 22 17 -8`, null, '#081331a6', 2);
    }
  });
  for (let j = 0; j < 11; j++) {
    const x = -243 + j * 48.6,
      y = -120 * Math.sqrt(1 - (x / 260) ** 2);
    crest(c, r, x, y, 0.34, tone);
    rosette(c, r, x, y + 5, r(15, 51), tone === 1 ? 2 : tone === 0 ? 0 : 1);
    if (j === 2 || j === 6) anemone(c, r, x - 18, y + 13, 42, tone === 1 ? 1 : 0);
    if (j % 3 === 1)
      for (let k = 0; k < 4; k++) fungi(c, r, x + r(-20, 25), y + 9, r(19, 50), tone === 1 ? 1 : 0);
  }
  for (let j = 0; j < 11; j++) {
    const x = r(-232, 232),
      y = 112 * Math.sqrt(1 - (x / 260) ** 2),
      len = r(25, 84);
    path(c, `M${x} ${y - 7}q-18 ${len * 0.53} -5 ${len}`, null, '#071c38', r(1, 4));
    if (j % 3 === 0) dot(c, x - 5, y - 7 + len, 2.7, '#5ed8cc');
  }
  c.restore();
}
const inkstone = '#071431';
export function buildGarden(add) {
  const plate = make(add);
  for (let i = 0; i < 4; i++)
    plate('kelp' + i, 275, 502, (c) => {
      const r = random(413 + i * 177);
      for (let j = 0; j < 4; j++)
        frond(c, r, 126 + r(-41, 41), 510, r(235, 436), r(-0.185, 0.18), j % 2 ? i : 4, 19);
    });
  for (let i = 0; i < 3; i++)
    plate('fan' + i, 420, 340, (c) => coral(c, random(27 + i), 201, 332, 269, 0.14, i, 6));
  for (let k = 0; k < 2; k++)
    plate('garden' + k, 745, 675, (c, w, h) => reef(c, random(0x67059 + k * 6673), w, h, k, k === 0));
  for (let i = 0; i < 8; i++) plate('rock' + i, 600, 468, (c) => shelf(c, random(14 + i * 328), i));
}
