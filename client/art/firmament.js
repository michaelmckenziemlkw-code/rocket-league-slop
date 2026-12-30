import { make } from './optics.js';
import { grad, halo, dot, oval, path, glint, clip } from './actors/paint.js';
import { random, TAU } from '../../shared/math.js';
const { cos, sin } = Math;
const r2 = (c, x, y, w, h, fill) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
function evening(c, w, h) {
  const r = random(492);
  const air = grad(
    c,
    0,
    0,
    0,
    h,
    '#060f30',
    [0.29, '#253c85'],
    [0.56, '#665baf'],
    [0.76, '#e58da1'],
    [0.93, '#feb786'],
    '#fff2ae',
  );
  r2(c, 0, 0, w, h, air);
  const flare = halo(c, w * 0.73, h * 0.78, h, '#ffe697bb', [0.22, '#ffb88855'], '#ffb88800');
  r2(c, 0, 0, w, h, flare);
  // Paint a ribbon of stardust across the zenith.
  for (let i = 0; i < 1760; i++) {
    const k = r(-0.08, 1.08),
      x = w * k,
      y = h * (0.55 - 0.51 * k + 0.08 * sin(k * 9)) + r(-81, 75);
    const v = r(23, 138);
    dot(c, x, y, v, halo(c, x, y, v, i % 3 ? '#8f94ff1a' : '#33b4ef22', '#bc8cef00'));
  }
  for (let i = 0; i < 4300; i++) {
    const x = r(-5, w + 5),
      y = r(-4, h * 0.79),
      p = r();
    const cluster = i > 1100;
    const yy = cluster ? h * (0.55 - (0.51 * x) / w + 0.08 * sin((x / w) * 9)) + r(-91, 111) + r(-37, 33) : y;
    const radius = p ** 10 * (cluster ? 1.11 : 2.08) + 0.28;
    c.globalAlpha = r(0.21, 0.98);
    const light = i % 4 ? '#fff5d5' : '#88dff4';
    if (radius > 1.83) {
      dot(c, x, yy, 23, halo(c, x, yy, 23, '#d9d4ff85', '#a48df000'));
      glint(c, x, yy, radius * 3.1, light);
    }
    dot(c, x, yy, radius, light);
  }
  c.globalAlpha = 1;
  for (let j = 0; j < 3; j++) {
    const y = h * (0.64 + 0.115 * j);
    for (let i = 0; i < 10; i++) {
      const x = r(-92, w + 40),
        cy = y + r(-79, 74),
        v = r(45, 180);
      const tint = j === 0 ? '#ffbfa840' : j === 1 ? '#e7a7c58c' : '#a478af8c';
      for (let b = 0; b < 17; b++) {
        const a = r(-1, 1);
        oval(
          c,
          x + a * v,
          cy + r(0, 0.1) * v - r(0, 0.28) * v * (1 - a * a),
          v * r(0.28, 0.61),
          v * r(0.03, 0.14),
          tint,
        );
      }
      const l = v * r(0.74, 1.48);
      oval(c, x, cy + 6, l, v * 0.063, '#ffc39773');
      for (let i = 0; i < 6; i++)
        oval(c, x + r(-v, v), cy + r(4, 38), l * r(0.11, 0.61), r(0.51, 1.93), '#ffdfb184');
    }
  }
  for (let j = 0; j < 3; j++) {
    const mid = 539 + j * 27,
      tints = ['#98568e75', '#6041798c', '#352859cc'];
    c.beginPath();
    c.moveTo(-2, h + 30);
    for (let x = -2; x <= w + 7; x += 11) {
      const y =
        mid + 19 * sin(0.009 * x + j * 1.07) + 14 * sin(0.026 * x + j * 9) + 9 * cos(0.05 * x - j) + r(-5, 9);
      c.lineTo(x, y);
    }
    c.lineTo(w + 11, h + 27);
    c.closePath();
    c.fillStyle = tints[j];
    c.fill();
  }
}
function moon(c) {
  const r = random(22115);
  const body = dot(c, 160, 160, 142, grad(c, 151, 23, 190, 306, '#ffffe8', '#fff5bf', '#ffbf70'), '#ffecac', 3);
  clip(c, body, () => {
    for (let i = 0; i < 352; i++) {
      const x = r(8, 313),
        y = r(10, 315),
        rr = r(1, 21);
      dot(c, x, y, rr, i % 3 ? '#ebaf5c26' : '#fffad641');
      dot(c, x - rr * 0.19, y - rr * 0.14, rr * 0.8, '#fff7dd3e');
    }
  });
  dot(c, 160, 160, 150, null, '#fff3b165', 2);
}
function water(c, w, h) {
  const r = random(1273);
  r2(
    c,
    0,
    0,
    w,
    h,
    grad(c, 0, 0, 0, h, '#f29798', [0.1, '#a879a5'], [0.27, '#385e8a'], [0.59, '#13456c'], '#06183c'),
  );
  for (let i = 0; i < 3900; i++) {
    const x = r(0, w),
      z = r(),
      y = z ** 1.45 * h;
    const size = r(14, 86) * (0.31 + z * 0.66);
    oval(
      c,
      x,
      y,
      size,
      Math.max(0.5, r(0.001, 0.08) * size),
      i % 3 ? '#04265a70' : '#f3c1dc38',
      null,
      0,
      0.009 * sin(y),
    );
  }
}
function cape(c, w, h) {
  const r = random(443);
  const stone = grad(c, 0, 175, 0, h, '#392c53', '#112143', '#051326');
  const gold = '#ffd481';
  // Window lights, steps and roofs taper into the sea.
  for (let layer = 0; layer <= 1; layer++) {
    const base = h * 0.79 + layer * 55;
    for (let i = 0; i < 31; i++) {
      const x = r(48, w - 128),
        k = x / w;
      const y = base - (1 - k) * 90 + sin(k * 24) * 23 + r(-44, 5);
      const v = r(16, 54);
      const paint = layer ? '#0c1935' : '#372a50';
      r2(c, x, y, v, 220, paint);
      r2(c, x + v * 0.49, y, v * 0.51, 154, layer ? '#362443' : '#774460');
      if (i % 3) r2(c, x + v * 0.15, y - v * 0.52, v * 0.13, v, paint);
      path(c, `M${x - 4} ${y} L${x + v * 0.5} ${y - v * 0.51} l${v * 0.62} ${v * 0.51}Z`, paint);
      path(c, `M${x + v * 0.5} ${y - v * 0.51}l${v * 0.62} ${v * 0.51}H${x + v * 0.93}Z`, '#f19983af');
      for (let j = 0; j < 6; j++)
        if (r() > 0.3)
          r2(
            c,
            x + 6 + (j % 3) * v * 0.24,
            y + 6 + Math.floor(j / 3) * 14,
            4,
            8,
            r() > 0.24 ? gold : '#f89656',
          );
    }
  }
  // Copper domes, lookout and a crane in silhouette.
  const slate = '#102344';
  path(c, 'M363 352V267L379 252V240L401 181L424 238V253L434 270V354Z', slate);
  path(c, 'M402 182L425 238H415ZM407 261L431 267H404Z', '#ec9469');
  r2(c, 395, 237, 17, 14, gold);
  r2(c, 401, 155, 2, 33, slate);
  dot(c, 402, 155, 4, gold);
  path(c, 'M548 402V353Q545 311 585 298Q620 305 625 353V409', slate);
  r2(c, 583, 275, 2.4, 28, slate);
  path(c, 'M581 299Q609 311 613 346H626Q620 308 581 299Z', '#f5946e');
  path(c, 'M548 349H623M561 329Q582 318 612 332', null, '#744064', 5);
  for (let i = 0; i < 5; i++) r2(c, 558 + 12 * i, 356, 6, 14, gold);
  path(c, 'M641 438L645 352H650L657 438ZM645 356L711 337L716 342L652 365Z', slate);
  path(
    c,
    'M648 401L693 346M709 342V399M710 391L713 401Q706 408 703 398M647 351Q610 340 584 290',
    null,
    slate,
    2.5,
  );
  path(
    c,
    'M-12 139 Q89 130 188 230L254 289L351 272Q414 402 481 399L640 407L677 436L722 456L754 484H-12Z',
    stone,
  );
  path(
    c,
    'M-12 139 Q89 130 188 230L254 289L351 272Q414 402 481 399L640 407L677 436L722 456L754 484',
    null,
    '#f8936e9a',
    3,
  );
  for (let i = 0; i < 58; i++) {
    const x = r(1, w),
      y = 185 + x * 0.47 + 31 * sin(x * 0.05);
    const s = r(16, 41);
    path(c, `M${x} ${y}l${s} 19 -14 161 -29 25Z`, '#1b2b4c91');
  }
  for (let i = 0; i < 135; i++) {
    const x = r(8, 485),
      y = 195 + x * 0.51 + r(39, 238),
      s = r(0.25, 1.5);
    path(c, `M${x} ${y}l${16 * s} ${-26 * s} ${-4 * s} ${62 * s}Z`, i % 5 ? '#142447af' : '#38406694');
  }
  path(c, 'M13 141L84 152L161 192M45 144V84Q99 126 197 115M218 165Q314 238 397 206', null, '#30213a', 3);
  for (let i = 0; i < 13; i++) {
    const x = 45 + i * 11.4,
      z = i / 13,
      y = 84 + 84 * z - 53 * z * z;
    r2(c, x, y, 1.2, 9, slate);
    dot(c, x, y + 9, 3.8, gold);
    dot(c, x, y + 9, 14, halo(c, x, y + 9, 14, '#ffb156b5', '#ffe6ab00'));
  }
  path(c, 'M19 141L55 120L91 151V183H19Z', slate);
  path(c, 'M41 166L46 78L50 140Z', slate);
  r2(c, 63, 140, 11, 15, gold);
  path(c, 'M136 180Q200 195 280 258L303 311H185L108 241Z', '#182441');
  path(c, 'M111 221L111 195L150 171L190 195V254Z', '#1b2b47');
  path(c, 'M99 201L150 165L189 193L174 190L150 176Z', '#0a1c39');
  for (let i = 0; i < 3; i++) r2(c, 121 + 17 * i, 197, 8, 16, gold);
  c.translate(196, 0);
  path(c, 'M-51 250L-34 90H34L51 250Z', grad(c, -41, 0, 50, 0, '#1a2243', '#313157', '#7a495a'));
  path(c, 'M-45 196L-42 156L40 119L44 160Z', '#141835');
  path(c, 'M-51 250L-34 90L-26 90L-46 250Z', '#132240');
  path(c, 'M40 143L49 230H43ZM-51 250L37 233L51 250Z', '#ffd99973');
  path(c, 'M-35 93H35M-38 130H38M-41 179H43M-45 222H47', null, '#0611298c', 2);
  for (const y of [114, 160, 217]) r2(c, 9, y, 7, 17, gold);
  for (let i = 0; i < 5; i++) r2(c, -33 + 14 * i, 58, 11, 26, '#ffdc8d');
  r2(c, -48, 85, 96, 9, '#0c1833');
  path(c, 'M-50 71H50M-50 85L-32 99H32L50 85', null, '#081331', 2);
  for (let x = -50; x <= 50; x += 10) r2(c, x, 71, 2, 15, slate);
  path(c, 'M-49 57L-24 44L0 21L24 44L49 57Z', '#171831');
  path(c, 'M2 21L29 47L49 57L23 53ZM0 25L14 44L9 43Z', '#ffd69c9e');
  path(c, 'M-44 56H44M-23 45H23', null, slate, 4);
  r2(c, -2, 7, 4, 26, gold);
  dot(c, 0, 6, 5, '#fff1c1');
  dot(c, 0, 71, 91, halo(c, 0, 71, 91, '#fff5bbef', '#ff7b4311', '#ff754300'));
}
export function buildFirmament(add) {
  const plate = make(add);
  plate('twilight', 1270, 610, evening);
  plate('moon', 320, 320, moon);
  plate('tide', 1120, 324, water);
  plate('cape', 755, 480, cape);
}
