import { random, cream, path, oval, dot, grad, halo, clip, glow, glint, rig } from './paint.js';

const deep = '#060b21';
const red = '#ff364c';
const edge = '#8de8ff';
const spines = '#ff6071';

function sting(c, x, y, r) {
  dot(c, x, y, r * 1.5, '#401431');
  dot(c, x, y, r, '#ff445b');
  dot(c, x, y - 0.28 * r, 0.59 * r, '#ffda91');
  glow(c, x, y, r * 3.2, '#ff283c', 0.38);
}

// Long glass teeth have a darker root and a fine taper. Unlike the decorative
// spines, all the hooked tips bend back into the mouth.
function tooth(c, x, y, width, length, offset) {
  c.save();
  c.translate(x, y);
  c.scale(width, length);
  const blade = new Path2D();
  blade.moveTo(-0.5, -0.11);
  blade.quadraticCurveTo(-0.67, 0.42, offset, 1);
  blade.quadraticCurveTo(0.6, 0.35, 0.5, -0.09);
  blade.closePath();
  const g = grad(c, 0, -0.12, 0, 1, '#da5165', '#ffc49a', cream, '#ecffff');
  path(c, blade, g);
  blade.moveTo(-0.44, 0);
  blade.quadraticCurveTo(-0.4, 0.52, offset, 1);
  c.clip(blade);
  path(c, 'M-.58 -.1L.16 -.1Q-.32 .5 .48 1L-2 1Z', '#8e20523d');
  c.restore();
}

function tail(c) {
  const shape = 'M211 252Q122 254 18 143Q52 230 20 239Q55 272 33 303Q62 324 5 409Q105 355 200 351Z';
  path(c, shape, grad(c, 17, 222, 209, 287, '#ff8081', '#a42e55', '#393057', '#0b142a'), deep, 6);
  clip(c, shape, () => {
    for (let i = 0; i < 10; i++) {
      const px = 196 - Math.abs(i - 5) * 5;
      const py = 300 + 5 * (i - 5);
      const qx = 12 + Math.cos(i * 2.5) * 6;
      const qy = 149 + i * 31;
      const ray = new Path2D();
      ray.moveTo(px, py);
      ray.quadraticCurveTo(95, 295 + (i - 5) * 11, qx, qy);
      path(c, ray, null, '#0f112c', 7);
      path(c, ray, null, i % 2 === 0 ? '#fb374f' : '#985781', 2);
    }
    for (let i = 0; i < 7; i++) sting(c, 68 + Math.sin(i / 2) * 10, 230 + i * 20, 2.3 + i * 0.17);
  });
  path(c, 'M14 139Q96 233 215 255', null, edge, 6);
  path(c, 'M15 140Q74 211 135 229', null, '#edffff', 2.3);
  path(c, 'M31 304Q50 332 8 406', null, spines, 4);
}

function crown(c) {
  const ridge =
    'M515 144Q396 95 324 41Q333 89 302 64Q336 110 252 63Q267 108 232 95Q272 155 193 111Q213 161 173 151Q200 203 134 184Q180 232 175 269L392 226Z';
  path(c, ridge, grad(c, 352, 45, 332, 215, '#fd646c', '#9c3656', '#61315b', '#1b1a3b', '#0e1028'), deep, 5);
  clip(c, ridge, () => {
    for (let i = 0; i < 19; i++) {
      const x = 440 - i * 13,
        y = 44 + (i / 18) ** 2 * 178;
      const ray = 'M' + (x - 85) + ' ' + (y - 31) + 'q87 65 67 172';
      path(c, ray, null, i % 2 ? '#5b3e715c' : '#1513326e', i % 2 ? 4 : 8);
    }
    for (const [x, y, j] of [
      [324, 41, 98],
      [252, 63, 109],
      [193, 111, 85],
      [134, 184, 78],
    ]) {
      const d = 'M' + x + ' ' + y + 'q' + j + ' 35 ' + j + ' 137';
      path(c, d, null, '#0f172b', 14);
      path(c, d, null, grad(c, x, y, x + 37, y + 93, '#eeffff', '#45b8d7', '#133256'), 5);
    }
  });
  path(
    c,
    'M324 41Q364 74 409 94M252 63Q278 80 298 96M193 111Q221 128 232 126M134 184Q157 191 170 203',
    null,
    edge,
    5,
  );
  for (const [x, y] of [
    [305, 68],
    [237, 99],
    [173, 155],
  ]) {
    path(c, 'M' + x + ' ' + y + 'q68 37 58 79q-16 -43 -58 -79', '#58bdda');
  }
}

function body(c) {
  crown(c);
  path(
    c,
    'M173 298Q161 388 122 417Q206 391 223 420Q228 396 260 423Q272 409 334 464Q297 371 306 339Z',
    grad(c, 198, 445, 217, 363, '#fd555f', '#4b1b42', '#0d0e25'),
    deep,
    5,
  );
  path(c, 'M126 413Q182 388 206 309M227 421Q218 368 249 340M270 378Q276 428 317 446', null, '#fe5267', 3.5);
  const silhouette =
    'M161 254C255 266 287 97 457 110Q530 96 591 147Q627 155 705 226L713 249Q593 278 515 323C563 355 576 419 512 455C439 497 343 443 256 387Q207 354 160 351Q188 306 161 254Z';
  path(
    c,
    silhouette,
    halo(c, 430, 91, 372, '#a3eaff', '#4385aa', '#29375f', '#17152f', '#080e22', '#063554'),
    deep,
    7,
  );
  clip(c, silhouette, () => {
    path(c, 'M165 273Q290 224 394 159Q293 280 169 309Z', '#8279c430');
    path(c, 'M162 307C256 289 373 160 512 162Q383 157 307 281Q210 325 159 343Z', '#0811275e');
    path(c, 'M333 162Q457 97 618 210Q432 158 333 239Z', '#b6ffff18');
    path(c, 'M406 303Q352 415 156 332Q360 471 453 494Q326 411 406 303Z', '#73215470');
    path(c, 'M436 430Q408 350 501 261Q396 419 540 421Q537 500 481 495Z', '#641d4254');
    const rng = random(9821);
    // Graduated, broken scale edges pick up a second, colder light.
    for (let row = 0; row < 14; row++) {
      for (let j = 0; j < 12; j++) {
        const x = 175 + j * 18 + 9 * (row % 2);
        const y = 168 + row * 17 - j * 5;
        if (rng() < 0.31) continue;
        const d = 'M' + x + ' ' + y + 'q-15 18 6 16';
        path(c, d, null, rng() > 0.33 ? '#0710296d' : '#dcf8ff38', rng() * 3 + 1);
      }
    }
    const marks = 'M170 287Q230 284 309 214Q350 184 381 184';
    path(c, marks, null, '#073151af', 17);
    path(c, marks, null, '#58e1ea', 2.5);
    for (const [x, y, s] of [
      [189, 287, 3],
      [209, 281, 4],
      [231, 271, 4],
      [252, 259, 5],
      [275, 243, 6],
      [299, 224, 6],
      [324, 206, 7],
      [350, 193, 7],
      [380, 186, 6],
      [223, 306, 2],
      [253, 286, 3],
      [274, 274, 4],
      [288, 264, 2],
    ]) {
      dot(c, x, y, s * 1.35, '#071728');
      dot(c, x, y, s, '#3da4c9');
      dot(c, x, y - 2, s * 0.55, '#aeffff');
    }
    for (let i = 0; i < 116; i++) {
      const x = 232 + rng() * 365;
      const y = 104 + rng() * 264;
      dot(c, x, y, 1 + rng() * 2.7, i % 3 ? '#dee7ff32' : '#0b0c2baa');
    }
    // Backlit gills.
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(347 + i * 34, 227 - i * 8);
      c.scale(1, 0.77 + i * 0.22);
      const g = 'M22 -17Q-24 34 8 105Q-45 44 22 -17';
      path(c, g, grad(c, 7, -16, -5, 95, '#78203f', '#ff3150', '#ff8b67', '#ce1e45'), deep, 7);
      path(c, 'M14 1Q-22 33 -1 79', null, '#ffdb91', 4);
      path(c, 'M4 -16Q-24 14 -25 28', null, '#549fbc', 4);
      glow(c, -8, 41, 47, '#ff2640', 0.32);
      c.restore();
    }
    path(c, 'M442 170Q485 145 510 155Q533 125 592 179Q525 164 483 239Z', '#152444a1');
    // Angular cheek plates.
    path(
      c,
      'M455 191Q463 220 490 260Q463 289 455 333Q429 276 455 191',
      grad(c, 447, 198, 471, 330, '#58b8dc', '#252854', '#140e2a'),
      deep,
      5,
    );
    path(c, 'M446 149Q471 130 511 137Q464 145 467 159Z', '#98eeff89');
    path(c, 'M510 269Q596 258 659 213Q616 239 620 187L689 215L717 239Z', '#34618c');
    path(c, 'M597 260Q653 227 676 232Q647 235 650 243Z', '#98e2ff9d');
    oval(c, 657, 216, 11, 6, deep, '#79a7cf', 2.5, 0.47);
    for (const [x, y, s] of [
      [466, 250, 5],
      [479, 271, 3],
      [461, 273, 2.1],
      [470, 283, 3],
    ])
      sting(c, x, y, s);
  });
  path(c, 'M162 253C255 266 287 97 457 110Q530 96 591 147Q627 155 705 226', null, '#57c5e1', 7);
  path(c, 'M297 180Q361 103 467 110M510 112Q549 116 580 142M618 161Q658 179 698 220', null, '#d3ffff', 3.8);
  path(c, 'M178 351Q226 362 257 386Q350 448 435 461', null, '#ae4a7b', 4);
  // Upper jaw. The red arc behind the teeth is visible when the fish opens wide.
  path(
    c,
    'M466 348Q503 249 700 230Q729 240 705 259Q570 285 495 354Z',
    grad(c, 541, 250, 566, 326, '#250e23', '#b31c3d', '#ff304d', '#440d28'),
    deep,
    6,
  );
  for (const [x, y, w, l] of [
    [497, 318, 11, 29],
    [510, 305, 11, 40],
    [523, 297, 12, 22],
    [537, 287, 13, 35],
    [551, 280, 14, 39],
    [567, 276, 12, 28],
    [581, 269, 17, 50],
    [598, 264, 14, 30],
    [614, 260, 14, 49],
    [629, 256, 13, 32],
    [645, 254, 15, 51],
    [661, 249, 14, 32],
    [676, 249, 19, 66],
    [695, 245, 17, 40],
  ]) {
    tooth(c, x, y, w, l, -0.3 - 0.009 * l);
  }
  path(c, 'M478 327Q517 266 619 248L699 236', null, '#fb5054', 9);
  path(c, 'M518 287Q608 240 696 234', null, '#ff966e', 3.6);
}

function mandible(c) {
  // Upper edge of the opening travels with the jaw; angular fins extend below.
  path(
    c,
    'M473 312Q572 411 705 343Q737 384 670 409Q600 477 489 430L407 389Z',
    grad(c, 576, 336, 581, 455, '#ee384e', '#951d3d', '#351637', '#201532', '#23577a'),
    deep,
    6,
  );
  path(
    c,
    'M624 385Q595 481 524 508Q506 452 467 451Q413 470 332 425Q422 439 445 355Z',
    grad(c, 498, 373, 470, 486, '#10102a', '#231432', '#293962'),
    deep,
    4,
  );
  path(c, 'M370 440Q449 459 494 416Q468 448 531 488Q541 454 585 435', null, '#82456a', 5);
  path(
    c,
    'M463 312Q579 384 709 345Q725 358 708 373Q597 433 462 349Z',
    grad(c, 540, 356, 553, 402, '#511233', '#9d1c44', '#fc4656', '#3b1032'),
    deep,
    5,
  );
  path(
    c,
    'M483 336Q548 393 659 371Q560 372 506 317Q463 296 483 336',
    grad(c, 520, 318, 512, 363, '#e34b72', '#97103a', '#441330'),
  );
  for (const [x, y, w, l] of [
    [491, 338, 10, 26],
    [506, 345, 11, 31],
    [521, 354, 15, 32],
    [536, 361, 12, 29],
    [550, 367, 14, 38],
    [566, 373, 14, 28],
    [581, 374, 12, 45],
    [595, 374, 15, 33],
    [611, 376, 12, 45],
    [627, 375, 18, 24],
    [641, 371, 14, 41],
    [655, 368, 17, 25],
    [672, 363, 19, 48],
    [688, 358, 16, 30],
    [703, 351, 18, 65],
  ]) {
    tooth(c, x, y, w, -l, -0.5 - l * 0.01);
  }
  path(c, 'M471 325Q573 409 709 350', null, '#f83b52', 10);
  path(c, 'M577 378Q643 385 713 347', null, '#ff968e', 4);
  path(
    c,
    'M455 344Q565 451 706 371Q648 442 564 439Q453 439 436 393Z',
    grad(c, 549, 386, 541, 444, '#0a0c1e', '#132546', '#294669', '#1a1b37'),
  );
  path(c, 'M492 414Q593 475 698 389M635 418Q648 412 663 403', null, '#518eac', 3);
  for (let i = 0; i < 7; i++) sting(c, 520 + i * 18, 406 + 9 * Math.sin(i * 0.49), 3 + i * 0.45);
  path(
    c,
    'M444 291Q452 324 477 315Q479 351 505 380Q455 380 441 411Q415 347 444 291Z',
    grad(c, 450, 295, 457, 412, '#101129', '#202445', '#0c1128'),
  );
  path(c, 'M449 327Q456 338 470 332Q459 339 454 360Q450 339 449 327', '#455785');
  sting(c, 455, 367, 3.8);
  sting(c, 449, 379, 2.1);
}

function fin(c) {
  const outline = 'M351 318Q342 280 264 323Q212 354 128 339Q193 365 197 389Q255 379 263 407Q290 381 322 379Z';
  path(c, outline, grad(c, 282, 307, 271, 399, '#345d89', '#151632', '#982651', '#fc6a69'), deep, 6);
  clip(c, outline, () => {
    for (let i = 0; i < 8; i++) {
      const d = 'M337 ' + (308 + i * 4) + 'Q256 ' + (315 + i * 8) + ' ' + (147 + i * 18) + ' ' + (343 + i * 12);
      path(c, d, null, deep, 7);
      path(c, d, null, i % 2 ? '#5e5884' : '#dc4464', 2.4);
    }
  });
  path(c, 'M141 340Q212 353 264 323Q314 294 337 311', null, '#71bcdf', 4.2);
}

function eye(c) {
  const sclera = 'M481 176Q530 177 594 217Q577 268 522 248Q480 235 481 176';
  path(
    c,
    'M461 153Q551 166 611 220Q582 284 515 257Q470 235 461 153Z',
    grad(c, 527, 185, 519, 263, '#0a1026', '#2a1130', '#630f36', '#1a1229'),
    deep,
    6,
  );
  path(c, sclera, halo(c, 552, 222, 68, '#fffccf', '#ffeb8f', '#ff5b3f', '#ed203d'), deep, 6);
  clip(c, sclera, () => {
    glow(c, 558, 228, 70, '#ffed81');
    oval(c, 559, 216, 19, 34, '#ff272b', '#fff39c', 4, -0.16);
    oval(c, 560, 216, 10.3, 32, '#191027', '#9e1a3c', 3, -0.16);
    dot(c, 567, 219, 5.5, cream);
    dot(c, 574, 229, 2.7, '#fffdeb');
  });
  path(
    c,
    'M449 141Q539 147 611 219Q477 183 449 141Z',
    grad(c, 495, 143, 515, 181, '#a2f6ff', '#376b92', '#101536'),
    deep,
    5,
  );
  path(c, 'M453 142Q528 148 589 199', null, edge, 4);
  path(c, 'M497 246Q529 276 571 261', null, '#318ea3', 3);
  glow(c, 543, 218, 66, '#ff2b39', 0.31);
}

function lure(c) {
  path(
    c,
    'M458 107C530 -24 661 -40 694 108C679 -6 569 -16 492 113Q467 133 458 107',
    grad(c, 520, 8, 537, 107, '#c6ffff', '#41799d', '#121a3b', '#273557'),
    deep,
    5,
  );
  path(c, 'M461 104Q531 -14 626 13Q680 31 693 101', null, '#86f0ff', 5);
  path(c, 'M456 107Q467 94 481 88Q508 85 505 104', null, deep, 6);
  path(c, 'M683 100Q690 83 700 102L702 118L682 118Z', '#bb1540', deep, 4);
  dot(c, 693, 131, 27, halo(c, 702, 139, 34, cream, '#ffcc61', '#f32f44', '#7b193c'), deep, 5);
  path(c, 'M671 133Q673 111 690 111', null, '#ffaab2', 4);
  glint(c, 688, 129, 10);
  glow(c, 694, 131, 74, red, 0.7);
}

export function buildAngler(plate) {
  plate('tail', -4, 124, 224, 302, tail);
  plate('angler', 109, 29, 622, 462, body);
  plate('bite', 319, 265, 426, 257, mandible);
  plate('fin', 116, 281, 253, 144, fin);
  plate('stare', 437, 118, 195, 175, eye);
  plate('lure', 440, -26, 345, 263, lure);
  plate(
    'rage',
    -97,
    -99,
    194,
    198,
    (c) => {
      glow(c, 0, 0, 95, '#ff0f36', 0.72);
      glow(c, 0, 0, 45, '#ff3019', 0.91);
      glow(c, 0, 0, 32, '#ffffad');
      glint(c, 0, 0, 34);
    },
    1,
    0,
  );
  plate(
    'ferocity',
    451,
    122,
    275,
    242,
    (c) => {
      glow(c, 553, 219, 83, '#ff1826', 0.59);
      glow(c, 611, 278, 77, '#ff3817', 0.51);
      glow(c, 668, 271, 55, '#ff2b21', 0.47);
      path(c, 'M559 270Q629 240 699 236', null, '#ff6a50', 6);
      path(c, 'M570 268Q606 246 694 240', null, '#ffd663', 2);
    },
    1,
    0,
  );
  plate(
    'gills',
    268,
    137,
    216,
    202,
    (c) => {
      for (let i = 0; i < 3; i++) glow(c, 337 + i * 34, 257 - i * 8, 60, '#ff1630', 0.53);
      glow(c, 383, 234, 91, '#ff2740', 0.47);
    },
    1,
    0,
  );
}

export function drawAngler(draw, x, y, width, t, { facing = 1, tilt = 0, rage = 0 } = {}) {
  const part = rig(draw, x, y, width / 750, 440, 290, facing, tilt);
  const beat = t * 5.08;
  const wag = Math.sin(beat) + rage * 0.34 * Math.sin(beat * 2);
  const breath = Math.sin(t * 3.2);
  part('tail', 189, 297, wag * 0.21, 0.94 + Math.cos(beat) * 0.07, 1 + breath * 0.04);
  part('angler');
  part('bite', 464, 331, 0.015 + 0.04 * breath + rage * (0.24 + 0.03 * wag));
  part('fin', 332, 328, -0.16 * wag - 0.07 * breath, 0.94 + 0.06 * Math.sin(beat + 0.75));
  part('gills', 388, 245, 0, 1, 1, 0.05 + 0.05 * breath + rage * 0.74);
  if (rage > 0.01) part('ferocity', 0, 0, 0, 1, 1, rage);
  part('stare', 542, 205, -0.07 * rage, 1, 1 + 0.13 * rage);
  const a = 0.043 * Math.sin(t * 2.58 + 0.2) + 0.025 * wag - 0.03 * rage;
  const pulse = 0.65 + 0.13 * Math.sin(t * 5) + 0.33 * rage;
  part('lure', 472, 116, a);
  part(
    'rage',
    0,
    0,
    0,
    pulse,
    pulse,
    0.79,
    472 + 221 * Math.cos(a) - 15 * Math.sin(a),
    116 + 221 * Math.sin(a) + 15 * Math.cos(a),
  );
}
