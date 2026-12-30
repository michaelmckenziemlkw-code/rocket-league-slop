import { path, dot, oval, grad, halo, glow } from './actors/paint.js';
import { TAU } from '../../shared/math.js';
import { pose, sides, line, star, split, weather, silk, fronds, fringe, plinth } from './landmarks-relief.js';

const dark = '#191238',
  ink = '#150c2c',
  slate = '#3c3371',
  silver = '#cfbde7',
  lilac = '#8d83cd',
  amber = '#e7ae7a';
const relief = (c, x, u) => grad(c, x, 0, u, 0, dark, '#64548f', '#886699', '#5d4f84', '#282152', ink);
const copper = (c, x, u) =>
  grad(c, x, 0, u, 0, '#3f2653', '#bb707b', '#eac687', '#b26464', '#5d324c', '#372749');

function windowRose(c) {
  const x = 320,
    y = 225;
  pose(c, x, y, 0, 1, 1, () => {
    dot(c, 0, 0, 124, halo(c, 14, -30, 143, '#c894f4', '#7053c3', '#2e2886', '#281556'), dark, 11);
    dot(c, 0, 0, 117, null, '#ebaa89', 2.4);
    for (let i = 0; i < 16; i++) {
      pose(c, 0, 0, (i * TAU) / 16, 1, 1, () => {
        const petal = 'M0 -47Q-37 -85 0 -107Q35 -84 0 -47Z';
        path(
          c,
          petal,
          grad(
            c,
            0,
            -103,
            0,
            -49,
            ...(i % 2
              ? ['#8ee0ff', '#478fe0', '#6953d2', '#cb74ff']
              : ['#ffeec7', '#e98ab4', '#ba4eb3', '#8a59dc']),
          ),
          dark,
          4.6,
        );
        line(c, 'M0 -105V-52M-15 -79Q0 -62 15 -79', dark, 2.1);
        path(c, 'M-5 -83L0 -92L6 -83L0 -74Z', i % 2 ? '#b0e1ff' : '#ffc699');
        dot(c, 0, -111, 3.8, amber, dark, 2);
        dot(c, 20, -94, 4, i % 2 ? '#fda88f' : '#a7d7fd');
        path(c, 'M-7 -45L0 -60L7 -45Z', dark);
      });
    }
    dot(c, 0, 0, 47, grad(c, -41, -20, 26, 47, '#896ec7', '#786bda', '#dc74da'), dark, 6);
    dot(c, 0, 0, 41, null, amber, 2.3);
    for (let i = 0; i < 8; i++) {
      pose(c, 0, 0, (TAU * i) / 8, 1, 1, () => {
        path(c, 'M0 -42L12 -18L0 -7L-12 -18Z', '#de8bca', slate, 2.8);
        path(c, 'M0 -41L6 -23L0 -18L-6 -23Z', '#ffdfbb');
      });
    }
    dot(c, 0, 0, 13, '#fff5b8', amber, 4);
    star(c, 0, 0, 32, '#fff6b8', 8, 0.2);
    glow(c, 0, 0, 73, '#ffc37f', 0.38);
    // A missing panel and damaged leadwork on the lower right.
    path(c, 'M47 64L61 51L65 67L71 73L81 62L77 79L55 93L52 76L47 77Z', slate, ink, 3);
    split(c, 55, 72, -1.7, 62, 99);
  });
}

function chime(c, x, y, angle) {
  pose(c, x, y, angle, 1, 1, () => {
    line(c, 'M0 -45L0 0', ink, 8);
    line(c, 'M-2 -45L-2 0', amber, 2);
    path(
      c,
      'M-35 42Q-22 26 -20 -6Q-18 -14 -5 -18L0 -27L7 -17Q21 -12 23 14Q23 29 36 42Z',
      copper(c, -33, 34),
      ink,
      4,
    );
    line(c, 'M-20 1Q0 -8 19 1M-29 32Q0 21 29 32', dark, 4.2);
    star(c, 0, 14, 10, '#ffe29f', 8, 0.43);
    oval(c, 0, 42, 36, 9, dark, amber, 3.6);
    oval(c, 0, 50, 6, 9, amber, dark, 2);
  });
}

function belfry(c, side) {
  path(c, 'M-51 402L-47 -1L-14 -37L21 -29L47 3L49 411Z', relief(c, -52, 51), dark, 5);
  path(
    c,
    'M-36 167V45Q-33 10 0 -8Q35 8 37 44V167Z',
    grad(c, -13, 7, 9, 165, ink, '#38235a', '#6a4e95'),
    dark,
    5,
  );
  line(c, 'M-42 124V39Q-41 6 0 -18Q38 3 43 47V124', '#bba8da', 3);
  for (const x of [-47, 47]) line(c, 'M' + x + ' 0V231', slate, 8);
  chime(c, 0, 47, side < 0 ? 0.29 : -0.12);
  for (const y of [145, 157, 254, 283]) {
    line(c, 'M-56 ' + y + 'H56', ink, 12);
    line(c, 'M-52 ' + y + 'H52', '#8d6197', 6);
    line(c, 'M-52 ' + (y - 3) + 'H52', silver, 2);
  }
  if (side < 0) {
    const broken = 'M-47 -6L-32 -73L-11 -64L-18 -49L3 -39L4 -70L17 -58L26 -73L42 -51L52 1Q0 -22 -47 -6Z';
    path(c, broken, grad(c, -31, -71, 50, -29, lilac, slate, dark), dark, 4);
    line(c, 'M-32 -73L-11 -64L-18 -49L3 -39L4 -70L17 -58L26 -73L42 -51', silver, 3);
    split(c, 24, -65, 1.9, 48, 251);
    silk(c, -6, -58, 65, 58, 27, dark, '#7f60ad', 15);
    fronds(c, -26, -68, 37, -0.46, dark, slate, lilac, 149);
  } else {
    path(
      c,
      'M-59 13Q-22 -62 0 -163Q21 -64 59 13Q0 -53 -59 13Z',
      grad(c, -41, -44, 25, -35, dark, '#735eac', '#5d4a9c', '#26224d'),
      dark,
      6,
    );
    line(c, 'M-57 9Q-14 -69 0 -161Q20 -60 59 10', lilac, 3);
    line(c, 'M0 -159V-27M-21 -10Q0 -17 22 -10', amber, 3.4);
    star(c, 0, -158, 19, '#ebbc91', 4, 0.17);
    for (const dir of [-1, 1]) {
      const x = dir * 48;
      path(c, `M${x - 13} 7l13 -76 13 76Z`, slate, dark, 4.3);
      dot(c, x, -72, 5, amber);
    }
    line(c, 'M-52 2Q0 -46 52 2', amber, 4);
  }
  split(c, 44, 156, 1.89, 68, 764);
  fringe(c, -50, 145, 98, 15, dark, lilac);
  silk(c, 22, 150, 30, 85, 32, slate, '#776798', 10);
}

function cathedral(c) {
  sides(c, 320, () => {
    const wing = 'M104 120C204 325 258 102 303 345Q255 206 151 299L138 455H91Z';
    path(c, wing, relief(c, 101, 271), dark, 5);
    line(c, 'M126 220Q222 291 281 241M151 176L216 228', lilac, 3.7);
  });
  const facade = 'M155 550L159 208Q179 103 320 60Q455 99 481 208L477 551Z';
  path(c, facade, grad(c, 316, 71, 333, 516, '#9076a3', '#5c5197', '#534277', '#21183d', '#372255'), dark, 6.2);
  weather(c, facade, 145, 72, 314, 343, 333, 585);
  sides(c, 320, () => {
    line(c, 'M163 218Q138 135 0 59', ink, 16);
    line(c, 'M163 218Q138 135 0 59', silver, 4);
    line(c, 'M151 250Q136 129 0 79', slate, 14);
    line(c, 'M151 250Q136 129 0 79', amber, 3);
    path(c, 'M117 408V115L142 41L164 117V400Z', relief(c, 115, 162), ink, 6);
    path(c, 'M130 395V139L143 97L151 134V398Z', slate);
    dot(c, 142, 58, 6, amber);
    for (let i = 0; i < 5; i++) {
      line(c, `M115 ${136 + i * 41}H165`, ink, 8);
      line(c, `M115 ${132 + i * 41}H165`, lilac, 3);
    }
  });
  path(c, 'M279 80Q309 60 320 22Q331 60 361 80L320 97Z', slate, dark, 4);
  path(c, 'M320 12L333 68L320 93L307 68Z', amber, dark, 3);
  star(c, 320, 63, 12, dark, 8);
  windowRose(c);
  pose(c, 99, 194, -0.099, 1, 1, () => belfry(c, -1));
  pose(c, 530, 188, 0.018, 1, 1, () => belfry(c, 1));
  glow(c, 280, 174, 113, '#9b93ff', 0.26);
  fringe(c, 206, 132, 62, 395, slate, silver, 5);
  silk(c, 227, 134, 41, 38, 702, dark, lilac, 9);
}

function pipe(c, x, top, h, w, cut) {
  pose(c, x, top, 0, w / 32, h / 180, () => {
    const d = cut ? 'M-15 0L-6 7L-3 -8L6 -1L11 -11L15 -4V168H-15Z' : 'M-15 0H15V162L0 180L-15 162Z';
    path(c, d, relief(c, -15, 16), ink, 3);
    if (cut) {
      line(c, 'M-15 0L-6 7L-3 -8L6 -1L11 -11L15 -4', silver, 3);
      split(c, -2, 2, 1.21, 32, x);
    } else {
      oval(c, 0, 0, 15, 4, dark, amber, 2.5);
      oval(c, 0, 6, 15, 3, null, '#5e4988', 2.1);
      path(c, 'M-10 10Q-3 15 11 10L0 23Z', lilac);
    }
    line(c, 'M-8 26V99M-8 111V131', silver, 2.3);
    line(c, 'M6 17V131', slate, 2.1);
    path(c, 'M-11 149V144L0 132L11 144V149Q0 146 -11 149Z', ink);
    line(c, 'M-11 150H11', amber, 3.6);
  });
}

function organ(c) {
  const riser = 'M65 466Q177 496 320 459Q457 498 575 464L582 572H63Z';
  path(c, riser, grad(c, 275, 460, 293, 594, dark, '#63457a', ink), ink, 6);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = 320 + side * (218 - i * 25);
      const top = i === 0 ? 316 : 312 + Math.sin((i - 3) * 0.65) * 70;
      const cut = side < 0 && [1, 2, 4].includes(i);
      pipe(c, x, top + (cut ? 43 : 0), 526 - top - (cut ? 43 : 0), 24, cut);
    }
    pose(c, 320, 0, 0, side, 1, () => {
      line(c, 'M43 408Q146 412 245 335', dark, 13);
      line(c, 'M43 405Q146 408 245 334', amber, 4);
      line(c, 'M39 465Q109 506 265 454', ink, 18);
      line(c, 'M39 465Q109 506 265 454', lilac, 8);
      for (let i = 0; i < 7; i++) {
        const x = 49 + i * 29;
        star(c, x, 475 + Math.sin(i * 0.59) * 8, 6.5, i % 2 ? amber : '#eee2ff');
      }
    });
  }
  for (let i = -1; i <= 1; i++) pipe(c, 320 + i * 27, 351 + Math.abs(i) * 23, 165 - i * i * 21, 29, false);
  path(c, 'M218 499Q305 468 320 422Q347 479 422 499L382 529L321 485L256 531Z', copper(c, 220, 407), ink, 5);
  dot(c, 320, 471, 31, slate, dark, 6);
  star(c, 320, 471, 28, amber);
  dot(c, 320, 471, 7, silver);
}

export function choir(c) {
  cathedral(c);
  organ(c);
  silk(c, 138, 461, 110, 110, 719, dark, lilac, 25);
  silk(c, 465, 470, 40, 78, 526, dark, lilac, 20);
  fringe(c, 89, 456, 62, 952, slate, lilac);
  fringe(c, 411, 474, 92, 155, dark, '#9da9eb');
  plinth(c, 512, dark, '#342960', lilac, 339);
  fronds(c, 565, 545, 157, 0.15, dark, '#52477a', lilac, 36, 13);
  fronds(c, 131, 557, 123, -0.53, ink, slate, lilac, 43, 9);
  fronds(c, 67, 515, 74, -0.45, ink, '#3b2b5b', '#8967b5', 15, 8);
  fronds(c, 382, 565, 80, 0.2, dark, slate, lilac, 806, 12);
}
