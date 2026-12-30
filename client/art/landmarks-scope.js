import { path, dot, oval, grad, halo, glow, glint, clip } from './actors/paint.js';
import { TAU, random } from '../../shared/math.js';
import { pose, line, star, split, weather, silk, fronds, fringe, plinth } from './landmarks-relief.js';

const dark = '#0a1a45',
  cold = '#286098',
  light = '#91f1ff',
  cyan = '#47bdd0',
  leaf = '#eecc83';
const alloy = (c, y, h) =>
  grad(c, 0, y, 0, y + h, '#74dedc', '#a5faff', '#3995bb', '#2e5696', '#0e244d', '#121b47', '#317491');
const trim = (c, y, h) =>
  grad(c, 0, y, 0, y + h, '#698eb7', '#c3cbce', '#fbdb93', '#91614a', '#4d3450', '#272553', '#808297');

function glass(c, x, y, width, length, angle, seed) {
  const r = random(seed);
  pose(c, x, y, angle, width / 50, length / 155, () => {
    const shape = 'M-12 0L-25 -108L-2 -155L22 -118L21 -17L11 7Z';
    path(c, shape, grad(c, -22, -76, 24, -83, '#78efed', '#296fa6', '#49d0ee', '#1e3477', '#144a8b'), dark, 3);
    path(c, 'M-23 -106L-2 -153L4 -113L-13 -69Z', '#c7fff788');
    path(c, 'M6 -107L-1 -147L19 -116L15 -13L2 -38Z', '#56a0fb91');
    line(c, 'M-12 -7L-24 -106L-2 -155L21 -118', light, 2.4);
    line(c, 'M-24 -106L5 -113L21 -118M-2 -151L5 -113L-1 -9', '#bdf9ff9f', 2);
    clip(c, shape, () => {
      for (let i = 0; i < 8; i++) {
        const py = r(-151, -33);
        path(c, `M-24 ${py}l47 -21v${r(1, 9)}l-48 21Z`, '#e1ffff29');
      }
    });
  });
}

function meridian(c) {
  pose(c, 301, 316, -0.19, 1, 1, () => {
    // Missing pieces of the cracked meridian open the view to the sky.
    for (let i = 0; i < 48; i++) {
      if ([6, 7, 9, 10, 37, 43].includes(i)) continue;
      pose(c, 0, 0, (i * TAU) / 48, 1, 1, () => {
        path(
          c,
          'M-16 -224L-18 -268H18L16 -224Z',
          grad(c, 0, -267, 0, -221, '#567eb1', '#243870', '#192659', '#205684'),
          dark,
          4,
        );
        line(c, 'M-14 -265L13 -265M-14 -228L16 -228', cyan, 3.8);
        for (let j = -1; j < 2; j++) line(c, `M${j * 9} -248v${j === 0 ? 16 : 9}`, leaf, 1.8);
        if (i % 5 === 0) {
          path(c, 'M-17 -248L0 -286L17 -248L0 -211Z', dark, leaf, 2.3);
          star(c, 0, -251, 13, light, 4, 0.34);
        } else dot(c, 0, -259, 3.5, light);
      });
    }
    const p = new Path2D();
    p.arc(0, 0, 203, -2.61, 0.71);
    line(c, p, dark, 7);
    line(c, p, cyan, 2.3);
    for (let i = 0; i < 14; i++) {
      const a = (i / 13) * 3.25 - 2.59;
      dot(c, Math.cos(a) * 203, Math.sin(a) * 203, 3.5, leaf);
    }
    line(c, 'M-82 -223L-53 -182L-15 -222L23 -193L63 -224L96 -184L121 -211', '#68c5ef', 1.8);
    for (const [x, y] of [
      [-53, -182],
      [23, -193],
      [96, -184],
    ]) {
      star(c, x, y, 11, '#ccffff', 4, 0.24);
      glow(c, x, y, 21, light, 0.57);
    }
  });
  const d = 'M100 572L93 446L126 348L200 318L304 219L407 251Q520 344 571 586Z';
  path(c, d, grad(c, 193, 304, 339, 524, '#183b78', '#102752', '#0f1742'), dark, 4);
  for (const [x, y, w, l, a] of [
    [136, 406, 51, 172, -0.25],
    [191, 340, 66, 156, 0.16],
    [287, 330, 35, 135, -0.25],
    [450, 426, 101, 228, 0.26],
    [488, 402, 76, 157, 0.66],
    [477, 422, 56, 136, -0.17],
    [226, 239, 37, 100, -0.42],
  ]) {
    glass(c, x, y, w, l, a, x);
  }
  silk(c, 273, 87, 27, 73, 4, dark, '#4caecc', 8);
  fronds(c, 141, 127, 45, -0.03, '#173560', '#3080a6', '#9ddcde', 84);
}

function tube(c, x, w, r, brass = false) {
  const d = `M${x} ${-r}H${x + w}V${r}H${x}Q${x - r * 0.61} 0 ${x} ${-r}Z`;
  path(c, d, brass ? trim(c, -r, 2 * r) : alloy(c, -r, 2 * r), dark, 4);
  if (w > 41) {
    weather(c, d, x - r * 0.25, -r, w + r * 0.25, 2 * r, Math.round(x + 1122), 155);
    line(c, `M${x + 4} ${-r + 5}H${x + w - 6}`, light, 2.8);
    line(c, `M${x - r * 0.12} ${r - 9}H${x + w - 3}`, '#327ead', 3);
  }
  oval(c, x + w, 0, r * 0.3, r, brass ? '#3d2648' : '#10245a', dark, 3.4);
  if (brass) {
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.49;
      dot(c, x + w * 0.75 - r * 0.3 * Math.cos(a), r * Math.sin(a), Math.min(3.1, r * 0.14), dark);
      dot(c, x + w * 0.75 - r * 0.3 * Math.cos(a), r * Math.sin(a) - 1.4, 1.5, leaf);
    }
  }
}

function telescope(c) {
  pose(c, 319, 263, -0.613, 1, 1, () => {
    // Eyepiece, stiffening rings, an engraved brass sleeve and its finder.
    tube(c, -278, 63, 18);
    tube(c, -287, 13, 22, true);
    tube(c, -238, 66, 26, true);
    tube(c, -210, 93, 38);
    tube(c, -179, 26, 43, true);
    tube(c, -130, 102, 48);
    tube(c, -61, 34, 52, true);
    tube(c, -31, 131, 69);
    tube(c, -4, 17, 75, true);
    tube(c, 92, 68, 77, true);
    tube(c, 124, 94, 83);
    tube(c, 164, 18, 89, true);
    tube(c, 202, 38, 97, true);
    const glassface = halo(c, 252, -14, 83, '#e8ffff', '#72faff', '#4cace1', '#29468b', '#0d2046');
    oval(c, 240, 0, 29, 92, glassface, dark, 5.3);
    oval(c, 240, 0, 22, 82, null, '#8bdada', 3);
    path(c, 'M230 -36Q232 -93 245 -63Q261 -19 228 9Z', '#daffffa6');
    oval(c, 241, -49, 5, 14, '#fffde5');
    line(c, 'M245 51Q253 28 256 -10', light, 3);
    glow(c, 244, -12, 71, '#71ffff', 0.33);
    star(c, 247, -17, 17, '#ffffde');
    line(c, 'M-21 -69V-97H85V-69M52 -96V-69', dark, 11);
    line(c, 'M-18 -72V-94H82V-69M51 -97V-69', leaf, 3.2);
    pose(c, -26, -108, 0, 0.93, 0.93, () => {
      tube(c, -42, 165, 11);
      tube(c, -44, 16, 14, true);
      tube(c, 96, 39, 19, true);
      oval(c, 135, 0, 6, 16, cyan, dark, 3);
    });
    for (let i = 0; i < 10; i++) {
      const x = -126 + i * 13;
      line(c, `M${x} -31v${i % 3 ? 5 : 12}`, '#e5ffff', 2.4);
    }
    line(c, 'M13 -26L44 9L62 -15L83 11', leaf, 2.3);
    for (const [x, y] of [
      [13, -26],
      [44, 9],
      [62, -15],
      [83, 11],
    ]) {
      dot(c, x, y, 5.4, dark);
      star(c, x, y, 8, light);
    }
    path(c, 'M146 -57L143 55L168 17L159 -17Z', dark);
    star(c, 153, -9, 16, leaf);
    split(c, 189, -80, 1.12, 66, 62);
  });
  silk(c, 175, 369, 46, 87, 883, dark, '#2985ac', 13);
  silk(c, 397, 287, 28, 119, 341, dark, '#405f98', 13);
}

function dais(c) {
  path(
    c,
    'M232 453L273 282L321 255L366 284L416 431Z',
    grad(c, 238, 405, 385, 421, dark, '#3375a1', '#89b2ba', '#2578a4', dark),
    dark,
    6,
  );
  line(c, 'M269 418L306 297M335 288L381 426', dark, 20);
  line(c, 'M269 418L306 297M335 288L381 426', leaf, 4);
  const canopy = 'M112 502Q182 354 346 393Q485 368 556 503Q342 544 112 502Z';
  path(c, canopy, grad(c, 143, 435, 539, 448, dark, '#226794', '#55c6d1', '#307bb3', '#2e4c85', dark), dark, 6);
  clip(c, canopy, () => {
    for (let j = -4; j <= 4; j++) {
      const x = 332 + j * 47;
      const d = `M${332 + j * 14} 370Q${x} 405 ${x} 519`;
      line(c, d, dark, 13);
      line(c, d, trim(c, 389, 126), 7);
      star(c, x + 2, 462, 11, light);
    }
  });
  weather(c, canopy, 117, 393, 433, 120, 816);
  // Two braces hold the equatorial mount with its inset moon.
  pose(c, 322, 293, 0.18, 1, 1, () => {
    const r = 73;
    const ring = trim(c, -r, 2 * r);
    for (let j = 0; j < 20; j++) {
      pose(c, 0, 0, (j * TAU) / 20, 1, 1, () => {
        path(c, 'M-7 -61L-7 -78H7L7 -61Z', cold, dark, 3.3);
        line(c, 'M-6 -76H6', cyan, 2.7);
      });
    }
    dot(c, 0, 0, 65, ring, dark, 5);
    dot(c, 0, 0, 49, cold, dark, 4.6);
    dot(c, 0, 0, 39, dark, light, 3);
    path(c, 'M-4 -28A28 28 0 1 0 22 17C-6 28 -19 -8 -4 -28Z', leaf);
    star(c, 12, -10, 11, light);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      dot(c, 57 * Math.cos(a), 57 * Math.sin(a), 3.7, dark);
    }
  });
  line(c, 'M109 501Q342 526 560 498', dark, 22);
  line(c, 'M109 501Q342 526 560 498', leaf, 4);
  fringe(c, 151, 477, 61, 44, dark, light, 8);
  fronds(c, 173, 473, 44, -0.38, dark, cold, light, 13);
}

export function scope(c) {
  meridian(c);
  telescope(c);
  dais(c);
  plinth(c, 490, dark, '#1b4778', cyan);
  for (const [x, y, w, l, a] of [
    [154, 555, 64, 126, -0.51],
    [86, 577, 61, 88, 0.31],
    [137, 559, 46, 87, 0.43],
    [535, 569, 54, 143, -0.12],
    [497, 540, 42, 99, -0.75],
    [554, 568, 46, 114, 0.49],
    [210, 571, 38, 81, -0.14],
  ]) {
    glass(c, x, y, w, l, a, x);
  }
  plinth(c, 505, dark, '#193662', '#599fc8', 763);
  fronds(c, 502, 567, 69, -0.27, dark, '#2b7286', '#87dfd7', 114);
  fronds(c, 133, 574, 56, -0.1, dark, '#2a7195', '#78dcde', 116);
  glow(c, 518, 460, 87, '#7aceff', 0.33);
  glint(c, 526, 432, 8, light);
}
