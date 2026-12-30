import { random, TAU } from '../../shared/math.js';
import { grad, halo, path, oval, clip, dot, glint, glow } from './actors/paint.js';
import { make } from './optics.js';

const ink = '#092340';
const shell = '#e7fff5';
const pearl = '#fff6c1';
const gold = '#ffcd6d';

// A four-cornered patch of starlight with rounded shoulders.
function star(c, x, y, size, fill, turn = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  path(c, 'M0 -1 C.16 -.3 .24 -.2 .81 0 C.27 .14 .13 .21 0 1 Q-.13 .22 -.81 0 Q-.13 -.18 0 -1Z', fill);
  c.restore();
}

function grain(c, rng, w, h, count) {
  for (let i = 0; i < count; i++) {
    const k = rng(0.5, 2.1);
    c.fillStyle = rng() > 0.5 ? '#c5fbff24' : '#16104225';
    c.fillRect(rng(0, w), rng(0, h), k, k * 0.84);
  }
}

// A long, thin trail of close-set freckles on the upper edge of each flipper.
function freckles(c, rng, points) {
  for (const [x, y, z] of points) {
    glow(c, x, y, 4.5 * z, '#ffd77c', 0.48);
    star(c, x, y, z * 1.35, pearl, 0.18);
    dot(c, x, y, z * 0.4, shell);
    for (let i = 0; i < 4; i++) dot(c, x + rng(-z * 2, z * 2), y + rng(-z, z), rng(0.65, 1.7), '#fff4bfbd');
  }
}

function tail(c) {
  const r = random(10057);
  const blade = path(
    c,
    'M10 144 C48 144 74 138 99 97 C129 49 164 10 254 9 C221 38 223 73 176 115 Q147 140 119 148 C188 130 260 169 304 255 Q272 241 232 247 C133 263 116 210 75 195 Q42 185 11 189Z',
    grad(c, 163, 9, 142, 258, '#c4fff3', '#35c3dd', '#166397', '#102962', '#18558d', '#34c8ca'),
    ink,
    5,
  );
  clip(c, blade, () => {
    path(c, 'M61 171 C140 123 172 110 237 25 Q219 112 121 150 Q224 160 299 248 Q155 169 61 171', '#091e4c85');
    path(c, 'M58 148 C146 64 154 32 241 10 C146 77 191 95 58 148', '#9dfff892');
    path(c, 'M71 178 C141 182 190 265 299 251 Q214 248 163 211 Q124 180 71 178', '#4cdef289');
    for (let i = 0; i < 11; i++) {
      const k = i / 10;
      path(c, `M50 156 C129 ${148 - k * 61} ${155 + 57 * k} 99 246 10`, null, '#b7ffff48', 1.7);
      path(c, `M51 165 C133 ${157 + 50 * k} 190 ${141 + 112 * k} 304 254`, null, '#57c6ed4f', 1.8);
    }
    for (let i = 0; i < 184; i++) dot(c, r(84, 309), r(8, 261), r(0.65, 2.9), '#bcfffa82');
    path(c, 'M57 134 C113 120 105 13 248 11 M125 147 Q247 124 308 263', null, '#b6fff4', 8);
    path(c, 'M82 187 C162 238 174 255 283 243 M90 132 Q176 67 201 37', null, '#ffecab', 2.4);
    freckles(c, r, [
      [163, 85, 5],
      [183, 63, 8],
      [195, 50, 3],
      [197, 203, 4],
      [218, 214, 9],
      [235, 216, 3],
    ]);
    grain(c, r, 312, 268, 3200);
  });
}

function fin(c) {
  const r = random(5161);
  const wing = path(
    c,
    'M11 46 C12 9 56 2 82 13 C148 35 159 88 232 106 Q266 115 285 146 C226 140 193 169 105 145 C60 133 3 98 11 46Z',
    grad(c, 132, 5, 121, 160, '#71e6e9', '#237fbb', '#133874', '#102655', '#1a6595', '#61f8e9'),
    ink,
    4.2,
  );
  clip(c, wing, () => {
    glow(c, 65, 41, 71, '#78d8fe', 0.28);
    path(c, 'M12 37 Q69 -7 132 61 T276 138 Q213 109 146 117 Q58 113 12 37', '#102b679e');
    for (let i = 0; i < 10; i++)
      path(
        c,
        `M8 ${26 + i * 7} C99 ${12 + i * 20} 169 ${144 - i * 3} 284 145`,
        null,
        i % 4 === 0 ? '#99e3fe66' : '#87c6ee35',
        2.5,
      );
    path(c, 'M12 57 C36 149 194 147 272 142 C197 152 24 186 12 57', '#93f8f2');
    path(c, 'M12 58 C44 152 186 137 269 142', null, '#ffd581', 2.6);
    path(c, 'M31 17 Q55 -2 96 17 C169 61 178 98 236 107', null, '#a6fcf5', 6);
    path(c, 'M17 55 Q17 14 60 17', null, '#91d5f09c', 3);
    for (let i = 0; i < 121; i++) dot(c, r(17, 271), r(6, 153), r(0.6, 2.4), '#d0fffb70');
    freckles(c, r, [
      [88, 75, 5],
      [110, 89, 9],
      [130, 99, 3.8],
      [154, 104, 4.8],
      [173, 117, 3.3],
    ]);
    grain(c, r, 292, 166, 3200);
  });
}

function dorsal(c) {
  const d = path(
    c,
    'M447 114 C501 125 520 45 623 62 Q580 91 602 182Z',
    grad(c, 513, 50, 537, 143, '#affff4', '#41cde6', '#16508f', '#122c65'),
    ink,
    4,
  );
  clip(c, d, () => {
    path(c, 'M486 115 Q540 61 623 59 Q562 79 545 108Z', '#c7fff5a6');
    path(c, 'M496 101 Q551 50 630 60', null, shell, 9);
    for (let i = 0; i < 7; i++) path(c, `M${523 + i * 12} 152 Q538 90 616 62`, null, '#49b0cb67', 2);
  });
}

const back =
  'M13 258 C11 209 28 158 70 115 C128 55 215 29 302 35 C407 40 477 76 552 120 C630 167 689 196 756 181 Q793 178 796 216 Q788 237 729 246 C602 264 570 350 450 400 C321 455 141 452 54 364 Q12 327 13 258Z';

function velvet(c, r) {
  glow(c, 216, 141, 209, '#46defc', 0.47);
  glow(c, 451, 217, 180, '#5158d6', 0.59);
  glow(c, 254, 262, 135, '#07204a', 0.6);
  path(c, 'M-17 172 C162 -25 379 31 502 92 Q682 201 807 174 Q677 202 554 146 Q196 -16 -17 172', '#baffff37');
  path(c, 'M8 256 C180 198 317 301 469 208 C589 148 687 253 805 186 L779 408 L19 447Z', '#11144e55');
  for (let i = 0; i < 25; i++) {
    const x = r(16, 744),
      y = r(60, 321);
    oval(c, x, y, r(6, 82), r(1.7, 13), r() > 0.46 ? '#47a3f51d' : '#081e511c', null, 0, r(-0.25, 0.25));
  }
  path(c, 'M23 185 C118 47 361 16 514 125 Q373 65 302 88 Q166 75 23 185', '#b2fffa2c');
  for (let i = 0; i < 815; i++) {
    const s = 0.45 + 3 * r() ** 5;
    dot(c, r(5, 773), r(30, 395), s, i % 5 ? '#b9fff74d' : '#eaffffae');
  }
  for (const [x, y] of [
    [266, 83],
    [84, 222],
    [336, 161],
    [228, 110],
    [512, 180],
    [495, 273],
    [640, 201],
    [71, 244],
    [571, 245],
    [420, 209],
  ]) {
    glow(c, x, y, 21, '#89f4ff', 0.31);
    glint(c, x, y, r(4, 12), '#d5fffc');
  }
  // Three long combs of caustic light along the flank.
  for (let i = 0; i < 7; i++) {
    const u = i * 8;
    path(
      c,
      `M348 ${332 + u} C498 ${207 + u} 536 ${306 - u * 0.36} 684 ${210 + u * 0.41}`,
      null,
      i % 3 ? '#7ed9f637' : '#8cffff68',
      i % 3 ? 2 : 3.3,
    );
  }
  path(
    c,
    'M320 304 C422 317 494 220 441 194 C406 176 371 238 408 248 Q436 251 436 224 M352 317 C446 297 498 178 534 225 Q544 244 522 248 Q499 246 512 231',
    null,
    '#68e1fc92',
    2.5,
  );
  for (let i = 0; i < 12; i++) {
    const f = i * 0.154;
    dot(c, 394 + 124 * Math.sin(f), 304 - 42 * (1 - Math.cos(f)), 2.8 + 1.4 * Math.cos(f * 3), '#9dffe5');
  }
}

function sky(c, r) {
  const points = [
    [171, 118, 5],
    [230, 90, 8],
    [306, 121, 5],
    [368, 95, 11],
    [430, 150, 5],
    [479, 130, 6],
    [541, 169, 10],
    [593, 179, 4.5],
    [643, 211, 6],
    [701, 207, 4],
  ];
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.strokeStyle = '#ffde8db0';
  c.lineWidth = 2;
  c.stroke();
  for (const [x, y, s] of points) {
    if (s >= 8) {
      dot(c, x, y, s * 1.55, null, '#ffe79ca4', 1.8);
      for (let i = 0; i < 11; i++)
        dot(c, x + Math.cos((i * TAU) / 11) * s * 2.15, y + Math.sin((i * TAU) / 11) * s * 2.15, 1.3, pearl);
    }
  }
  freckles(c, r, points);
  // A star cradled by a crescent, like the one on the adult's forehead.
  glow(c, 113, 166, 68, '#ffb354', 0.45);
  path(
    c,
    'M102 129 C69 185 110 199 149 173 C143 210 89 223 73 182 C65 157 76 139 102 129Z',
    grad(c, 70, 126, 131, 208, '#fff6b0', '#ffbe54', '#ffef96'),
    '#804a4152',
    2,
  );
  path(c, 'M73 161 Q79 137 100 130 M80 189 Q105 216 135 192', null, pearl, 3.2);
  star(c, 119, 154, 29, gold, 0.19);
  star(c, 119, 154, 19, '#fffad4', 0.19);
  for (const [x, y, s] of [
    [107, 113, 2.7],
    [127, 115, 3.1],
    [144, 122, 3.9],
    [156, 136, 2.2],
    [160, 150, 1.8],
    [157, 163, 1.3],
  ])
    dot(c, x, y, s, pearl);
}

function chin(c, r) {
  const belly = path(
    c,
    'M0 245 C40 297 104 324 169 303 C190 296 222 293 268 312 C390 369 515 303 602 268 Q669 241 777 223 L757 467 L0 465Z',
    grad(c, 172, 278, 192, 447, '#fff6d2', '#bcfaf3', '#6bc6da', '#397dad', '#0e305a'),
  );
  clip(c, belly, () => {
    for (let i = 0; i < 15; i++) {
      const a = 20 + i * 32;
      const d = `M${a} 288 Q${a + 41} ${432 - i * 0.75} ${a * 1.16 + 208} ${454 + i * 2}`;
      c.translate(-3, 4);
      path(c, d, null, '#0e5a896e', 5.2);
      c.translate(3, -4);
      path(c, d, null, '#e1fff66d', 3);
    }
    path(c, 'M4 261 C86 347 167 288 236 312 C355 357 460 338 656 254 L693 218 L4 223Z', '#fffad5b2');
    glow(c, 82, 314, 79, '#fffadb', 0.52);
    glow(c, 373, 344, 106, '#234281', 0.38);
    c.fillStyle = grad(c, 409, 249, 699, 261, '#0e305a00', '#0a2e6094', '#114175b2');
    c.fillRect(409, 211, 400, 230);
    glow(c, 137, 360, 115, '#ffe196', 0.21);
  });
  path(
    c,
    'M12 254 C37 282 102 332 170 301 Q187 291 199 299 C188 299 161 323 131 324 C86 326 37 301 12 270Z',
    '#081d3b',
  );
  path(c, 'M18 277 C55 315 123 345 177 309', null, '#fff9d8', 5);
  path(c, 'M15 248 Q64 293 111 299 Q60 300 15 248Z', '#9bf5ef');
  for (let i = 0; i < 25; i++) {
    const x = r(30, 151),
      y = 247 + Math.sin((x - 18) / 110) * 40 - r(0, 37),
      s = r(1.6, 4.1);
    dot(c, x, y, s, '#072f68ab');
    dot(c, x - 0.7, y - 1.6, s * 0.86, '#abf6f7aa');
  }
}

function cheek(c, r) {
  glow(c, 324, 268, 71, '#ea73ae', 0.62);
  oval(c, 327, 269, 51, 25, halo(c, 328, 270, 53, '#ff9586b3', '#fd85860a'), null, 0, -0.17);
  for (let i = 0; i < 4; i++) path(c, `M${296 + i * 14} 278l7 -13`, null, '#ffd2b493', 4);
  path(c, 'M279 271 L305 250 L325 262 L346 241 L367 254', null, '#ffce87cf', 1.6);
  freckles(c, r, [
    [279, 271, 4],
    [305, 250, 6],
    [325, 262, 4],
    [346, 241, 10],
    [367, 254, 4],
  ]);
  for (const [x, y, s] of [
    [312, 232, 3],
    [366, 226, 2.4],
    [346, 263, 3.6],
    [319, 276, 2.7],
    [285, 284, 2.4],
  ])
    dot(c, x, y, s, pearl);
}

function body(c) {
  const r = random(45611);
  dorsal(c);
  const hide = path(
    c,
    back,
    grad(
      c,
      226,
      34,
      258,
      429,
      '#d1fff6',
      [0.09, '#54dfef'],
      [0.25, '#2191cc'],
      [0.53, '#154b94'],
      [0.74, '#11275b'],
      '#172f59',
    ),
    ink,
    5.8,
  );
  clip(c, hide, () => {
    velvet(c, r);
    sky(c, r);
    chin(c, r);
    cheek(c, r);
    path(c, back, null, '#71eff6ad', 15);
    path(c, back, null, '#d8fff8', 5);
    path(c, 'M58 129 C145 32 303 7 423 63', null, '#f3ffff', 7);
    path(c, 'M46 162 Q113 63 268 53', null, '#b9fff7ae', 4);
    glow(c, 379, 341, 87, '#041638', 0.79);
    glow(c, 211, 186, 88, '#094a8b', 0.15);
    grain(c, r, 790, 443, 11000);
  });
  // The tail root blends into the moving flukes, with no rigid seam.
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = grad(c, 731, 0, 789, 0, '#0000', '#000');
  c.fillRect(710, 151, 90, 125);
  c.globalCompositeOperation = 'source-over';
}

function eye(c) {
  glow(c, 75, 71, 70, ink, 0.96);
  path(
    c,
    'M7 67 C12 32 35 6 72 7 C115 6 140 38 146 74 Q150 94 134 109 C114 132 49 144 18 105 Q6 91 7 67Z',
    ink,
  );
  path(
    c,
    'M14 71 C20 33 47 15 78 17 C120 18 138 61 138 82 Q131 111 92 119 C45 129 16 107 14 71Z',
    grad(c, 69, 20, 81, 124, '#4073a4', '#d2f3f5', '#fff9de', '#a7fff5'),
  );
  path(c, 'M15 72 C14 12 82 -17 123 31 Q66 -8 15 72Z', '#8df2f3');
  path(c, 'M38 131 Q89 152 125 123 Q84 151 38 131', '#3f95b7');
  path(c, 'M19 107 Q72 156 142 101 C130 134 53 158 19 107Z', '#9bf8ed');
  path(c, 'M107 26 Q142 64 153 44 Q151 62 134 65Z', ink);
}

function iris(c) {
  const ring = dot(
    c,
    58,
    58,
    54,
    grad(c, 47, 5, 64, 114, '#87413b', '#da7455', '#ffa443', '#ffdc6b', '#fff5bd'),
    ink,
    5,
  );
  clip(c, ring, () => {
    const r = random(7531);
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * TAU,
        u = Math.cos(a),
        v = Math.sin(a);
      const d = r(49, 55);
      path(
        c,
        `M${58 + u * 39} ${58 + v * 39}L${58 + u * d} ${58 + v * d}`,
        null,
        i % 4 ? '#fff9ada6' : '#be745790',
        2.4,
      );
    }
    dot(c, 54, 52, 43, grad(c, 54, 12, 54, 95, '#040f25', '#040e26', '#0a2145'), '#843b32', 2);
    path(
      c,
      'M14 37 C23 4 94 -16 104 42 Q81 29 56 39 Q29 49 14 37',
      grad(c, 49, 10, 57, 42, '#55bdd2a6', '#9ae3ff20'),
    );
    path(c, 'M55 92 Q79 90 91 70 Q88 98 55 92', '#69b9dd67');
    glow(c, 33, 30, 30, '#9bfff2', 0.47);
    dot(c, 34, 32, 13, '#fffff0');
    dot(c, 58, 28, 5, shell);
    dot(c, 24, 52, 4.7, '#daf7ff');
    glint(c, 79, 75, 13, '#fffada');
    dot(c, 76, 80, 3, pearl);
    path(c, 'M48 106 Q74 113 92 95', null, pearl, 4);
  });
}

// Aperture plates keep the pupil round even during the very short blink.
function blink(c, low) {
  c.translate(0, low ? -45 : -19);
  const edge = low ? 'M8 77 C38 58 98 55 146 75' : 'M9 75 C19 19 103 9 144 71';
  const lid = low ? edge + 'Q92 138 8 77Z' : edge + 'C137 135 28 142 9 75Z';
  path(c, lid, '#effcdb', ink, 9);
  clip(c, lid, () => {
    c.translate(10, 11);
    iris(c);
  });
  path(c, edge, null, ink, 10);
  c.translate(0, -6);
  path(c, edge, null, '#7adfe2', 2);
  c.translate(0, 6);
  path(c, low ? 'M11 89 Q80 137 142 86' : 'M21 110 Q72 154 138 99', null, '#b3fff5', 3);
  path(c, low ? 'M130 68 Q146 73 153 61 Q151 78 132 80' : 'M125 49 Q144 71 151 51 Q149 71 142 74', ink);
}

function brow(c) {
  path(c, 'M8 31 Q47 -21 111 31 Q54 8 8 31Z', '#9afaff');
  path(c, 'M6 38 Q48 -13 113 37 Q53 13 6 38Z', '#0a2851');
  path(c, 'M23 18 Q43 -4 80 13 Q45 10 23 18', '#eafffa86');
}

function eyelid(c) {
  path(c, 'M5 10 Q68 50 146 7 C127 56 30 55 5 10', '#183e75');
  path(c, 'M10 19 Q75 65 144 14 Q96 75 10 19', '#8dedfa');
  path(c, 'M5 7 C36 28 74 40 122 22 Q144 14 151 3 Q141 19 136 21 Q152 16 155 12 C146 38 47 70 5 7Z', '#061832');
  path(c, 'M18 7 Q68 45 131 10 Q73 37 18 7', '#72cce1');
  path(c, 'M107 37 Q124 41 140 26 Q126 33 111 31Z', '#071837');
}

function laugh(c) {
  const mouth = path(c, 'M8 7 C46 32 95 45 143 23 Q153 19 159 14 C111 103 29 70 8 7Z', '#481c3d', ink, 5);
  clip(c, mouth, () => {
    path(
      c,
      'M19 64 Q70 26 112 56 Q142 52 146 68 L131 82 L45 79Z',
      grad(c, 76, 42, 79, 71, '#fe8c96', '#ff636d'),
    );
    path(c, 'M40 55 Q59 44 89 51', null, '#ffc397', 3.6);
  });
  path(c, 'M42 56 Q104 101 151 31 Q106 111 42 56Z', shell);
}

// Each entry gives the raster dimensions and the pivot within the cutout.
// Keeping paint functions out of this table lets the game load only the rig.
const joints = {
  calfBody: [800, 452, 400, 235],
  calfTail: [312, 268, 54, 160],
  calfFin: [292, 166, 36, 49],
  calfEye: [156, 144, 78, 72],
  calfIris: [116, 116, 58, 58],
  calfBrow: [120, 46, 60, 23],
  calfLid: [160, 54, 80, 27],
  calfLaugh: [168, 85, 0, 0],
  calfBlink: [156, 119, 78, 59],
  calfWink: [156, 74, 78, 37],
};

export function buildCalf(add) {
  const paint = make(add);
  const brushes = {
    calfBody: body,
    calfTail: tail,
    calfFin: fin,
    calfEye: eye,
    calfIris: iris,
    calfBrow: brow,
    calfLid: eyelid,
    calfLaugh: laugh,
    calfBlink: (c) => blink(c, false),
    calfWink: (c) => blink(c, true),
  };
  for (const [name, brush] of Object.entries(brushes)) {
    const [w, h] = joints[name];
    paint(name, w, h, brush);
  }
}

// Drawn facing left. Mirroring after the pose makes positive tilt nose-down
// on either heading. The origin is the centre of the trunk, not the flukes.
export function drawCalf(
  r,
  x,
  y,
  width,
  t,
  { facing = 1, tilt = 0, mood = 'swim', alpha = 1, reduced = false } = {},
) {
  if (alpha <= 0 || width <= 0) return;
  const asleep = mood === 'sleep',
    happy = mood === 'happy';
  const time = reduced ? 0.69 : t;
  const side = facing < 0 ? 1 : -1,
    scale = width / 980;
  const [bodyWidth, bodyHeight, cx, cy] = joints.calfBody;
  const beat = time * (asleep ? 1.15 : happy ? 4.7 : 2.55);
  const breath = Math.sin(time * (asleep ? 1.27 : 1.9));
  const swell = asleep && !reduced ? 1 + 0.022 * breath : 1;
  const rocking = reduced ? 0 : (asleep ? 0.029 : happy ? 0.053 : 0.024) * Math.sin(beat - 0.8);
  const yaw = -tilt + (asleep ? -0.14 : happy ? 0.093 : 0) + rocking;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const amp = asleep ? 37 : happy ? 65 : 48;
  const wave = asleep ? 1.4 : 3.26;
  const phase = asleep ? -2.8 + 0.28 * breath : -beat;
  const flex = (u) => amp * u * u * Math.sin(phase + u * wave);
  const spine = flex(cx / bodyWidth);
  const level = (ax, ay) => (ay - cy) * swell + flex(ax / bodyWidth) - spine;
  // All joints use the same local curve as Renderer.bend. The snout and its
  // expression stay still relative to one another as the tail pushes off.
  function part(id, ax, ay, a = 0, sx = 1, sy = 1, tint = 0xffffff, swing = 0, p = 0) {
    const [w, h, px, py] = joints[id];
    const u = ax - cx,
      v = level(ax, ay);
    const dx = (w * 0.5 - px) * sx,
      dy = (h * 0.5 - py) * sy;
    const co = Math.cos(yaw + a),
      si = Math.sin(yaw + a);
    const X = x + side * scale * (c * u - s * v + co * dx - si * dy);
    const Y = y + scale * (s * u + c * v + si * dx + co * dy);
    const W = side * scale * w * sx,
      H = scale * h * sy;
    if (swing) r.bend(id, X, Y, W, H, side * (yaw + a), alpha, scale * swing, 3.8, p, false, tint);
    else r.draw(id, X, Y, W, H, side * (yaw + a), alpha, tint);
  }
  function shine(id, ax, ay, size, opacity, tint) {
    const u = ax - cx,
      v = level(ax, ay);
    r.draw(
      id,
      x + side * scale * (c * u - s * v),
      y + scale * (s * u + c * v),
      scale * size,
      scale * size,
      0,
      alpha * opacity,
      tint,
      true,
    );
  }
  const flap = Math.sin(beat * 0.76 - 0.87);
  part(
    'calfFin',
    252,
    355,
    asleep ? 0.31 + 0.07 * breath : 1.02 - 0.27 * flap,
    0.75,
    0.86,
    0x80a8ce,
    19,
    0.4 - beat,
  );
  const jointX = 744,
    u = jointX / bodyWidth;
  const a = phase + u * wave;
  const tangent = Math.atan((amp / bodyWidth) * (2 * u * Math.sin(a) + u * u * wave * Math.cos(a)));
  const wag = asleep ? -0.34 + 0.109 * breath : 0.17 * Math.sin(beat - 1.6);
  part('calfTail', jointX, 212, tangent + wag, 1, asleep ? 0.85 : 1, 0xffffff, asleep ? 11 : 35, 1.4 - beat);
  const midY = scale * ((bodyHeight * 0.5 - cy) * swell - spine);
  r.bend(
    'calfBody',
    x - side * s * midY,
    y + c * midY,
    side * bodyWidth * scale,
    bodyHeight * scale * swell,
    side * yaw,
    alpha,
    scale * amp,
    wave,
    phase,
  );
  part(
    'calfFin',
    368,
    311,
    asleep ? 2.16 + 0.065 * breath : happy ? 0.175 + 0.45 * flap : 0.46 + 0.34 * flap,
    1.04,
    1.06,
    0xffffff,
    asleep ? 8 : 27,
    -beat,
  );

  // The calf glances ahead, then blinks with a quick close and a slower lift.
  const cycle = time % (happy ? 3.9 : 8.7);
  const lash = cycle - (cycle > 6.54 ? 6.75 : cycle > 4.5 ? 6.27 : 2.1);
  const shut = happy ? 0.145 : 0.043;
  const opening = asleep ? 0 : Math.min(1, Math.max(0, (Math.abs(lash) - shut) / (lash < 0 ? 0.081 : 0.13)));
  const eyeY = 221 + (1 - opening) * 8;
  if (opening > 0.84) {
    const glance = 2.8 * Math.sin(time * 1.69) + 1.4 * Math.sin(time * 3.13);
    const v = happy ? -5 : 1.9 * Math.sin(time * 1.36) - 2;
    part('calfEye', 225, eyeY, 0, 1, 0.95 + 0.05 * opening);
    part('calfIris', 216 + glance, eyeY + v);
    shine('spark', 236 + glance, eyeY + v + 17, 19 + 7 * Math.cos(beat * 0.8), 0.54, 0xfffae3);
  } else if (opening > 0.47) {
    part('calfBlink', 225, eyeY + 6, 0, 1, 0.73 + opening * 0.38);
  } else if (opening > 0.17) {
    part('calfWink', 225, eyeY + 6, 0, 1, 0.54 + opening);
  } else {
    part('calfLid', 225, eyeY + 6, 0, 1, happy ? -1 : 1);
  }
  part(
    'calfBrow',
    226,
    asleep ? 190 + breath * 4 : happy ? 136 : 145 + (1 - opening) * 15 + breath * 4,
    asleep ? -0.06 : happy ? 0.025 : 0.23 + 0.044 * breath,
    1,
    asleep ? 0.72 : 1,
  );
  if (happy) part('calfLaugh', 31, 277, 0, 1, 0.97 + 0.049 * Math.sin(beat));
  const shimmer = 0.5 + 0.5 * Math.sin(beat * 0.69);
  shine('light', 118, 158, 144, asleep ? 0.16 : 0.26 + 0.16 * shimmer, 0xffcb65);
  shine('spark', 119, 154, asleep ? 29 : 44 + shimmer * 18, asleep ? 0.3 : 0.82, 0xfff3cd);
  shine('light', 367, 95, 108, asleep ? 0.12 : 0.17 + 0.13 * shimmer, 0xfde494);
  shine('spark', 541, 169, 32 + 18 * shimmer, asleep ? 0.18 : 0.65, 0xffedb5);
  if (happy) {
    shine('light', 346, 245, 112, 0.29 + 0.23 * shimmer, 0xffbe80);
    shine('spark', 345, 242, 22 + 26 * (1 - shimmer), 0.72, 0xfff0a6);
  }
}
