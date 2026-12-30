import { path, oval, dot, grad, halo, glow, clip } from './actors/paint.js';
import { TAU, random } from '../../shared/math.js';
import { pose, line, star, split, weather, silk, fronds, fringe, plinth } from './landmarks-relief.js';

const dark = '#241535',
  blood = '#703050',
  pink = '#f07876',
  petal = '#ffae87',
  deep = '#461d49';
const copper = (c, x, y, u, v) =>
  grad(c, x, y, u, v, '#3b1a42', '#863254', '#d06563', '#ffb678', '#f59080', '#572144');

function coral(c, x, y, length, angle, seed, shadow = false) {
  const r = random(seed);
  const base = shadow ? '#341b49' : '#581841';
  const arms = shadow ? '#66295d' : '#c33855';
  const tip = shadow ? '#a64b69' : '#ff996f';
  function branch(x, y, a, l, s, d) {
    const u = x + Math.sin(a) * l,
      v = y - Math.cos(a) * l;
    const k = x + Math.sin(a + r(-0.48, 0.48)) * l * 0.48;
    const bow = `M${x} ${y}Q${k} ${(y + v) * 0.5} ${u} ${v}`;
    line(c, bow, base, s + 1.8);
    line(c, bow, grad(c, x, y, u, v, d > 2 ? base : arms, d < 2 ? tip : arms), s);
    c.save();
    c.translate(-s * 0.23, -1);
    line(c, bow, tip + '99', s * 0.24 + 0.42);
    c.restore();
    if (d > 0) {
      branch(u, v, a + r(-0.38, 0.35), l * r(0.56, 0.82), s * 0.74, d - 1);
      const turn = r() > 0.5 ? 1 : -1;
      branch(u, v, a + turn * r(0.53, 1.08), l * r(0.46, 0.79), s * 0.58, d - 1);
      if (d > 2 || r() < 0.21)
        branch(
          (u + x + 2 * k) * 0.25,
          (v + y) * 0.5,
          a - turn * r(0.42, 0.85),
          l * r(0.4, 0.8),
          s * 0.62,
          d - 1,
        );
    } else {
      dot(c, u, v, s * r(0.62, 1.75), tip);
      if (!shadow && r() < 0.3) glow(c, u, v, s * 3.2, '#ffb17d', 0.5);
    }
  }
  branch(x, y, angle, length * 0.36, length * 0.084, 4);
}

function bud(c, x, y, k) {
  pose(c, x, y, 0, k, k, () => {
    path(
      c,
      'M-27 74C-40 24 -13 26 -41 -4Q-4 -1 0 -29Q10 -17 42 -6Q21 10 29 71Z',
      grad(c, -39, 6, 36, 22, deep, '#c05364', '#ffbb81', '#d44e58', '#62244a'),
      dark,
      3,
    );
    for (let i = -1; i < 2; i++) {
      const u = i * 15;
      path(
        c,
        `M${u - 5} 57V34Q${u - 6} 23 ${u} 15Q${u + 8} 26 ${u + 5} 35V57Z`,
        grad(c, 0, 16, 5, 62, '#fe9565', '#ffef9a', '#dd5572'),
        dark,
        3,
      );
    }
    const cap =
      'M-47 -4Q-53 -33 -28 -52Q-16 -57 0 -109Q13 -66 29 -55Q48 -43 47 -5L33 -1Q20 -25 0 -2Q-22 -22 -35 2Z';
    path(c, cap, grad(c, -37, -43, 35, -52, '#ad3153', '#fa8769', '#ffb789', '#a23f62', '#4b204a'), dark, 4);
    for (const dir of [-1, 1]) {
      line(c, `M0 -99Q${dir * 4} -52 ${dir * 17} -15M${dir * 38} -8Q${dir * 35} -50 0 -89`, '#802340', 3);
      dot(c, dir * 37, -1, 4, petal);
    }
    star(c, 0, -29, 11, '#ffd991');
    dot(c, 0, -110, 6.8, petal, dark, 3);
    line(c, 'M-34 2Q-2 17 34 2M-38 64Q0 76 40 64', dark, 6);
    line(c, 'M-34 0Q-2 15 34 0M-38 62Q0 74 40 62', petal, 2.4);
  });
}

// The terraces follow a logarithmic spiral. Successive whorls line up with
// each other to form a continuous nave of diminishing pointed windows.
function spiral(c) {
  const x = 278,
    y = 292;
  const radius = (t) => 301 * Math.exp(-0.181 * t);
  const a = (t) => 1.03 - t;
  const point = (t, k = 1) => [x + Math.cos(a(t)) * radius(t) * k, y + Math.sin(a(t)) * radius(t) * k];
  const curve = (a, b, k = 1) => {
    const p = new Path2D();
    for (let i = 0; i <= 128; i++) p.lineTo(...point(a + ((b - a) * i) / 128, k));
    return p;
  };
  const ovalScale = Math.exp(-0.181 * TAU);
  const length = 16.78,
    step = TAU / 17;
  const r = random(938);
  for (let i = 0; i < 45; i++) {
    const lo = i * step,
      hi = lo + step + 0.012,
      mid = (lo + hi) * 0.5;
    const mask = new Path2D();
    for (let n = 0; n < 11; n++) mask.lineTo(...point(lo + (hi - lo) * n * 0.1));
    for (let n = 10; n >= 0; n--) mask.lineTo(...point(lo + (hi - lo) * n * 0.1, ovalScale));
    mask.closePath();
    const [u, v] = point(mid),
      [innerX, innerY] = point(mid, ovalScale);
    const color = i % 3 ? '#ae4a67' : '#e26f69';
    const chamber = grad(c, u, v, innerX, innerY, '#ee9b7d', color, '#763151', '#461941', '#381844', '#914160');
    path(c, mask, chamber, dark, 4.2 * Math.min(1, radius(mid) / 144));
    clip(c, mask, () => {
      const k = radius(mid) / 190;
      const lit = i % 2 === 0;
      pose(c, u, v, a(mid) + Math.PI / 2, k, k, () => {
        const arch = 'M-12 118L-19 57Q-18 33 -2 17Q18 32 19 57L13 118Z';
        path(
          c,
          arch,
          grad(
            c,
            0,
            12,
            0,
            118,
            '#461f3d',
            lit ? '#ff8b6a' : '#982952',
            lit ? '#ffe68f' : '#eb6958',
            '#982f55',
            '#38193f',
          ),
          dark,
          4,
        );
        line(c, 'M-18 82L-21 56Q-20 33 -3 13Q19 27 21 55L18 76', petal, 3.8);
        path(c, 'M-1 48Q-12 44 -15 54Q-12 42 0 33Q12 43 15 54Q12 43 -1 48', dark);
        line(c, 'M-1 43V117M-17 58H15M-14 80H14', blood, 2);
        star(c, 0, 31, 5.6, '#ffe791');
        if (lit) glow(c, 1, 69, 34, '#ffa648', 0.52);
        for (let l = 0; l < 6; l++) {
          dot(c, -22 + l * 9, 8, 2.2, '#6c2e47');
          dot(c, -22 + l * 9, 6.9, 1.3, '#ffd185');
        }
      });
      for (let j = 0; j < 68; j++) {
        const [px, py] = point(r(lo, hi), r(ovalScale, 1));
        const l = r(1, 3.6);
        oval(c, px, py, l, l * 0.67, j % 2 ? '#ffab8657' : '#36183948');
      }
    });
    const [ex, ey] = point(hi),
      [ix, iy] = point(hi, ovalScale);
    line(c, `M${ex} ${ey}L${ix} ${iy}`, dark, kWidth(hi, 9));
    line(c, `M${ex} ${ey}L${ix} ${iy}`, copper(c, ix, iy, ex, ey), kWidth(hi, 5.5));
  }
  function kWidth(t, w) {
    return w * Math.min(1, radius(t) / 155);
  }
  for (let i = 0; i < 17; i++) {
    const p = curve(i, Math.min(length, i + 1.01));
    line(c, p, dark, kWidth(i, 19));
    line(c, p, '#e26a68', kWidth(i, 12));
    line(c, p, '#ffd694', kWidth(i, 4));
    for (let j = 0; j < 6; j++) {
      const [u, v] = point(i + j / 6);
      dot(c, u, v, kWidth(i, 3.8), blood);
      dot(c, u, v - 1, kWidth(i, 2.3), petal);
    }
  }
  dot(c, 278, 292, 17, halo(c, 273, 290, 20, '#fff2bb', '#ffad8b', '#cc4666', '#5b2248'), dark, 2);
  glow(c, 278, 292, 45, '#ff7755', 0.48);
}

function arcade(c) {
  pose(c, 82, 338, -0.13, 1, 1, () => {
    path(c, 'M-23 228V0H30V239Z', grad(c, -26, 0, 24, 0, '#2d2040', '#b04f5d', '#642453', dark), dark, 4);
    bud(c, 0, -28, 0.96);
    for (let i = 0; i < 3; i++) line(c, 'M' + (i * 15 - 13) + ' 52v127', dark, 6);
  });
  const colonnade =
    'M94 394Q375 484 553 302L555 566L508 566L510 405Q456 418 443 536L411 541Q390 439 358 459Q315 481 325 565L280 565Q274 475 238 463Q188 441 180 560H139Q141 463 94 445Z';
  path(c, colonnade, grad(c, 178, 415, 214, 571, '#a04058', '#421d42', '#241a39'), dark, 6);
  line(c, 'M89 394Q383 482 554 301', dark, 22);
  line(c, 'M89 393Q383 481 554 300', copper(c, 77, 377, 584, 360), 14);
  line(c, 'M111 393Q389 471 547 300', petal, 3.2);
  for (let i = 0; i <= 35; i++) {
    const t = i / 35;
    const x = (1 - t) * (1 - t) * 102 + 2 * t * (1 - t) * 381 + t * t * 551;
    const y = (1 - t) * (1 - t) * 393 + 2 * t * (1 - t) * 481 + t * t * 301;
    line(c, 'M' + x + ' ' + (y - 5) + 'v-21', dark, 4.7);
    dot(c, x, y - 25, 3.6, pink);
    if (i % 5 === 0) dot(c, x, y - 2, 6, '#f9b679', deep, 2);
  }
  line(c, 'M102 369Q381 457 551 277', dark, 6.7);
  line(c, 'M102 368Q381 456 551 276', pink, 3);
  weather(c, colonnade, 79, 359, 486, 197, 72);
  for (const [x, y] of [
    [152, 431],
    [280, 456],
    [424, 431],
    [529, 356],
  ]) {
    const l = 183 - (y - 354) * 0.5;
    line(c, 'M' + x + ' ' + y + 'v' + l, blood, 17);
    line(c, 'M' + (x + 3) + ' ' + (y + 8) + 'v' + l, dark, 4);
    line(c, 'M' + (x - 12) + ' ' + y + 'h25', dark, 12);
    line(c, 'M' + (x - 15) + ' ' + (y - 7) + 'h31', pink, 4);
    silk(c, x, y - 3, 46, 87, Math.round(x), deep, blood, 14);
  }
  split(c, 406, 420, 1.42, 60, 56);
}

export function gardens(c) {
  coral(c, 169, 279, 248, 0.002, 169, true);
  coral(c, 366, 232, 206, 0.48, 145, true);
  coral(c, 487, 380, 162, 0.45, 173, true);
  coral(c, 265, 157, 122, -0.59, 172);
  bud(c, 419, 121, 0.85);
  bud(c, 475, 196, 0.65);
  spiral(c);
  coral(c, 170, 253, 133, -0.61, 561);
  split(c, 507, 254, 1.76, 51, 221);
  coral(c, 185, 158, 148, 0.33, 47);
  silk(c, 219, 367, 41, 97, 253, deep, blood, 17);
  fringe(c, 409, 163, 52, 207, deep, petal, 5);
  fronds(c, 412, 158, 54, 0.43, deep, blood, petal, 26);
  arcade(c);
  bud(c, 538, 307, 1.05);
  coral(c, 529, 411, 129, 0.64, 185);
  fringe(c, 364, 402, 76, 571, deep, petal, 11);
  silk(c, 389, 407, 74, 79, 143, dark, '#bd445b', 22);
  coral(c, 388, 405, 146, 0.37, 161);
  coral(c, 170, 433, 170, 0.15, 26);
  fronds(c, 304, 423, 97, -0.43, deep, blood, petal, 582);
  fringe(c, 113, 401, 80, 745, blood, pink);
  plinth(c, 524, dark, deep, pink, 837);
  coral(c, 115, 550, 157, -0.37, 796);
  coral(c, 513, 542, 143, 0.62, 852);
  fronds(c, 214, 550, 109, -0.45, dark, blood, pink, 526);
  fronds(c, 468, 562, 146, -0.45, dark, blood, pink, 544);
}
