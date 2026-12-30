import { TAU, random, mix, ink, cream, path, oval, dot, grad, halo, clip, glow, glint, rig } from './paint.js';
import { buildPilot, showPilot } from './pilot.js';

export const paints = ['#ffb13e', '#40e5ce', '#ff6376', '#a999ff', '#90d85f', '#f8eaca'];

const bronze = '#532635';
const sky = '#adfcff';
const pearl = '#fffeda';
const cx = 560,
  cy = 290;

function metal(c, y, bottom) {
  return grad(
    c,
    0,
    y,
    0,
    bottom,
    '#3c6b7b',
    '#a3e6e1',
    '#fffaca',
    '#e49742',
    '#aa4c32',
    '#542636',
    '#211c32',
    '#97564b',
  );
}

function rivet(c, x, y, r = 5, dark = false) {
  oval(c, x, y + r * 0.34, r * 1.16, r * 1.18, '#241423b3');
  dot(c, x, y, r, dark ? '#472731' : grad(c, x, y - r, x, y + r, '#fff8bf', '#cf8844', '#793d34'));
  oval(c, x - r * 0.24, y - r * 0.44, r * 0.52, r * 0.25, dark ? '#bc826c' : '#fdfaf0', null, 0, -0.26);
}

function fluting(c, d, length, gap) {
  c.save();
  c.setLineDash([length, gap]);
  path(c, d, null, '#5b3035b0', 2);
  c.translate(0, -2);
  path(c, d, null, '#ffefaf90', 1);
  c.restore();
}

function enamel(c, color, x, y, radius) {
  const rim = mix(color, '#ebffff', 0.9);
  return halo(
    c,
    x,
    y,
    radius,
    rim,
    [0.09, mix(color, '#fffed1', 0.58)],
    [0.32, color],
    [0.63, mix(color, '#8a2739', 0.34)],
    [0.83, mix(color, '#2b1832', 0.73)],
    [0.95, '#1a1b32'],
    mix(color, '#296a80', 0.68),
  );
}

function deck(c, color) {
  // Articulated glass finder mounted above the dorsal shoulder.
  path(c, 'M353 139V61Q353 29 384 29H420', null, ink, 40);
  path(
    c,
    'M353 139V61Q353 29 384 29H420',
    null,
    grad(c, 339, 25, 371, 36, '#924735', '#ffd466', '#dc883b', '#803331', '#422334'),
    31,
  );
  path(c, 'M343 99L343 62Q343 21 378 19L411 19', null, '#bcffff', 5);
  path(c, 'M348 74L348 57Q349 39 359 34', null, pearl, 4);
  path(c, 'M333 84Q352 90 373 84L371 110L334 113Z', metal(c, 76, 117), ink, 4);
  path(c, 'M388 6L429 6L429 54L386 56Q395 31 388 6Z', metal(c, 6, 55), ink, 5);
  oval(c, 427, 30, 15, 25, '#543331', ink, 5);
  oval(c, 431, 30, 10, 19, grad(c, 430, 12, 432, 45, sky, '#28b6c4', '#122037'), '#ffdb8d', 2);
  oval(c, 432, 20, 4, 7, pearl, null, 0, 0.2);
  for (const x of [393, 401]) path(c, 'M' + x + ' 10q8 17 -1 39', null, '#723635', 2.5);
  // Lower ballast skids and a small flooded blue window in the machinery.
  path(
    c,
    'M394 434L381 482L348 503L636 505L605 464L592 430Z',
    grad(c, 375, 482, 640, 466, ink, '#3a4b60', '#101623', '#664433'),
    ink,
    7,
  );
  path(
    c,
    'M351 478Q478 520 580 487L647 459Q688 465 649 494Q596 540 464 530Q386 529 331 496Z',
    metal(c, 479, 533),
    ink,
    6,
  );
  path(c, 'M350 494Q430 531 571 515', null, '#cb854b', 5);
  path(c, 'M429 507Q537 521 612 495', null, '#12162b', 8);
  for (const [x, y] of [
    [455, 509],
    [482, 510],
    [509, 511],
    [536, 509],
    [563, 505],
    [590, 501],
  ])
    dot(c, x, y, 2.8, '#affcff');
  // Tail shroud, vents and a pair of fluted fins cut from bent copper sheet.
  for (const side of [1, -1]) {
    c.save();
    c.translate(0, 298);
    c.scale(1, side);
    const d = 'M129 -41Q95 -75 79 -148Q152 -129 192 -83L210 -35Z';
    path(c, d, grad(c, 85, -146, 180, -51, sky, color, '#a74634', '#2a1c31'), ink, 6);
    path(c, 'M89 -141Q103 -96 120 -76M135 -119Q135 -101 170 -79', null, '#dfce91', 4);
    path(c, 'M96 -121L131 -93M102 -133Q114 -109 147 -94', null, '#8d4a39', 3);
    path(c, 'M79 -147Q124 -142 165 -107', null, '#c7ffff', 4);
    c.restore();
  }
  path(c, 'M19 300Q32 270 87 275V322Q40 326 19 300Z', metal(c, 274, 324), ink, 6);
  path(
    c,
    'M55 253Q75 244 112 253L112 345L55 345Q34 297 55 253Z',
    grad(c, 0, 248, 0, 347, '#7bc1cb', '#526e79', '#192137', '#0b1528', '#50404a'),
    ink,
    6,
  );
  for (const x of [58, 72, 86]) {
    path(c, 'M' + x + ' 253q-13 39 0 90', null, metal(c, 234, 349), 6);
  }
  path(c, 'M88 235Q113 216 160 229L160 367Q116 376 88 365Q67 300 88 235Z', metal(c, 217, 363), ink, 6);
  path(c, 'M94 237Q79 294 94 360M106 236Q87 303 106 360', null, '#472235', 3.5);
  path(c, 'M117 231Q103 303 117 360', null, '#fdae57', 5);
}

function shell(c, color) {
  const body =
    'M137 226C236 198 271 117 408 91C565 60 704 106 744 232C797 400 645 538 431 486C258 443 237 394 137 369Q105 306 137 226Z';
  path(c, body, enamel(c, color, 411, 113, 405), ink, 9);
  clip(c, body, () => {
    path(c, 'M134 217C246 199 315 80 492 91Q355 110 256 193Q192 232 129 248Z', '#ffffdc5f');
    path(c, 'M133 253Q244 216 271 176L286 203Q196 250 129 266Z', '#fff4bd26');
    path(c, 'M129 337Q243 349 376 414Q296 399 142 359Z', '#7a201f34');
    const strip = 'M139 352C217 367 316 408 432 424L487 522Q298 446 209 392L128 365Z';
    path(c, strip, grad(c, 170, 348, 386, 467, '#483341', '#fff7b5', '#eea866', '#583037', '#201d31'));
    const seam = 'M165 216C123 278 143 364 166 381M211 191Q149 289 205 391M316 128Q187 234 297 431';
    path(c, seam, null, '#65353796', 4);
    path(
      c,
      'M166 217C127 278 146 361 169 377M215 191Q153 289 209 391M321 128Q192 234 301 431',
      null,
      '#fff2bb73',
      3,
    );
    fluting(c, 'M218 378Q172 280 232 183', 6, 9);
    for (const [x, y] of [
      [139, 259],
      [136, 333],
      [171, 257],
      [167, 322],
      [237, 232],
      [231, 256],
      [281, 175],
      [296, 188],
      [343, 156],
    ]) {
      rivet(c, x, y, 3.9);
    }
    // Shallow nickel grilles staggered to match the taper of the hull.
    for (let i = 0; i < 4; i++) {
      const x = 186 + i * 19;
      const y = 287 - 5 * i;
      const h = 45 + i * 6;
      c.save();
      c.translate(x, y);
      c.rotate(0.05 - i * 0.025);
      path(c, 'M0 0v' + h, null, '#ffdfa478', 15);
      path(c, 'M0 -4v' + h, null, '#5e312a', 13);
      path(c, 'M0 -6v' + (h - 3), null, '#191628', 10);
      path(c, 'M3 16v' + (h - 15), null, '#ab6545', 2);
      c.restore();
    }
    // Painted insignia. Star with a pennant tail set on a circular wash.
    dot(c, 325, 246, 40, '#38233329', '#401f2c42', 2.5);
    dot(c, 325, 246, 34, null, '#ffeeb869', 3);
    path(
      c,
      'M315 213Q324 231 357 224Q337 243 352 269Q325 258 306 278Q313 250 281 243Q315 236 315 213Z',
      '#fffbe6',
      '#975342',
      2.6,
    );
    path(c, 'M283 237l-32 5M278 248l-26 8M296 255l-21 7', null, '#fff8d0', 4.5);
    dot(c, 325, 245, 5.2, mix(color, '#f76928', 0.45));
    // Etched crosshatching on the underside.
    for (let i = 0; i < 33; i++) {
      path(
        c,
        'M' + (126 + i * 9) + ' ' + (348 + i * 2.6) + 'l-19 30',
        null,
        i % 2 ? '#150c2e38' : '#fffbb829',
        i % 4 ? 1 : 2,
      );
    }
    const rng = random(4210);
    for (let i = 0; i < 182; i++) {
      const x = 134 + rng() * 278,
        y = 113 + rng() * 330;
      const len = 2 + rng() ** 3 * 20;
      const a = (y - 298) / 230;
      path(
        c,
        'M' + x + ' ' + y + 'l' + len + ' ' + a * len * 0.6,
        null,
        i % 2 ? '#2e18342a' : '#fff0bd47',
        rng() * 1.6 + 0.5,
      );
    }
    path(c, 'M306 141Q376 96 506 101Q396 119 330 155Z', '#eefbde6d');
    path(c, 'M235 196Q270 170 277 168M348 132Q383 112 450 109M155 230L189 218', null, pearl, 5);
    path(
      c,
      'M198 210Q213 200 229 196M361 136Q375 129 384 128M413 115l18 -5M166 235l21 -7',
      null,
      '#ffffefa6',
      3,
    );
  });
  path(c, 'M136 225C237 194 292 111 407 91C508 68 626 83 685 132', null, sky, 7);
  path(c, 'M283 152Q333 111 396 99M484 82L528 83', null, '#fffedc', 4);
  path(c, 'M154 368Q212 383 276 422Q234 404 157 381Z', '#67afb6a3');
  // Cab shadows project onto the enamel instead of a uniform black outline.
  dot(c, cx - 8, cy + 10, 207, halo(c, cx - 8, cy + 10, 207, '#29162c87', [0.89, '#221127c9'], '#151a2e00'));
}

function cockpit(c, color) {
  const stripe = grad(
    c,
    381,
    100,
    588,
    489,
    sky,
    pearl,
    color,
    mix(color, '#87352a', 0.25),
    '#5a3035',
    '#171731',
    '#437289',
  );
  dot(c, cx, cy, 201, stripe, ink, 6);
  path(c, 'M369 225A201 201 0 0 1 705 150', null, '#dbffff', 6);
  dot(c, cx, cy, 184, '#352632', '#3d202b', 5);
  dot(
    c,
    cx,
    cy,
    158,
    grad(c, 536, 153, 607, 432, '#062844', '#266572', '#32a6ad', '#092438', '#081226'),
    ink,
    5,
  );
  // Backlit distant side of the glass, pipes and submerged cabin instruments.
  path(c, 'M436 203Q464 145 536 146Q639 137 694 222Q568 101 436 262Z', '#9cfeff49');
  path(c, 'M429 355Q428 175 561 164Q660 166 701 245', null, '#072334', 7);
  path(c, 'M426 300Q417 185 543 167M616 176Q674 199 695 241', null, '#73ddddd4', 3);
  path(
    c,
    'M423 350Q474 454 574 438Q665 445 708 320Q657 375 545 371Q470 365 423 350Z',
    grad(c, 520, 368, 550, 439, '#593439', '#252335', '#0a1427'),
  );
  path(
    c,
    'M703 283L688 290Q661 302 653 347L666 380L703 354Q719 317 703 283Z',
    grad(c, 672, 292, 700, 361, '#de8244', '#532a36', '#131b31'),
    ink,
    4,
  );
  for (let i = 0; i < 3; i++) dot(c, 677 - i * 7, 300 + i * 16, 3, cream);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18 + 0.012) * TAU;
    rivet(c, cx + Math.cos(a) * 192, cy + Math.sin(a) * 192, 5.5, i % 3 === 0);
  }
}

function dome(c) {
  // The glass lip is a proper mask around the independently animated pilot.
  const pad = new Path2D();
  pad.arc(cx, cy, 158, 0, TAU);
  pad.moveTo(cx + 181, cy);
  pad.arc(cx, cy, 181, TAU, 0, true);
  path(
    c,
    pad,
    grad(
      c,
      384,
      140,
      617,
      484,
      '#b8ffff',
      '#fff4ad',
      '#bb6c3e',
      '#6a3330',
      '#eca350',
      '#ffcb79',
      '#6b4038',
      '#181a2b',
    ),
  );
  dot(c, cx, cy, 167, null, '#361c32', 7);
  dot(
    c,
    cx,
    cy,
    161,
    null,
    grad(c, 421, 139, 624, 441, '#063141', '#278395', '#bcfaf0', '#25596c', '#241932', '#d9995b'),
    7,
  );
  clip(
    c,
    dot(
      c,
      cx,
      cy,
      158,
      halo(
        c,
        557,
        278,
        172,
        '#fffae600',
        [0.53, '#91ffff00'],
        [0.78, '#19cddd40'],
        [0.91, '#0780a889'],
        '#0b263ead',
      ),
    ),
    () => {
      path(
        c,
        'M397 329Q479 395 546 392Q648 392 716 333Q732 400 599 455L513 456Z',
        grad(c, 541, 389, 559, 464, '#29baba28', '#0b455a', '#082139'),
      );
      path(
        c,
        'M406 244C418 132 564 86 661 160C573 138 513 225 425 271Z',
        grad(c, 446, 133, 507, 251, '#caffffb2', '#75f8ff0b'),
      );
      path(
        c,
        'M691 187Q735 236 732 309Q699 242 650 231Q666 203 691 187',
        grad(c, 672, 193, 704, 265, '#eaffffae', '#c5ffff09'),
      );
      path(c, 'M474 408Q568 455 633 409Q544 435 474 408Z', '#24edff8d');
      path(c, 'M671 384Q706 342 712 261', null, '#9afbffbd', 5);
      path(c, 'M417 275Q421 224 460 180Q421 251 425 270Z', '#a6ffffe3');
      path(c, 'M423 294L427 310M689 357Q694 354 699 336M668 195Q688 216 694 242', null, '#ffffffb0', 4);
      oval(c, 475, 194, 31, 12, '#fbfff5', null, 0, -0.65);
      oval(c, 507, 168, 9, 6, '#ffffff', null, 0, -0.3);
      dot(c, 525, 162, 3.5, '#beffff');
      oval(c, 699, 264, 4, 8, '#ffffff', null, 0, -0.11);
      glow(c, 474, 190, 62, '#afffff', 0.35);
      glint(c, 454, 211, 13);
    },
  );
  path(c, 'M403 232Q425 153 526 123M640 142Q692 166 713 222', null, '#f5ffff', 3);
  // Headlight and its spring bracket stand proud of the dome.
  path(c, 'M741 328Q780 389 730 383Q708 379 703 361Z', metal(c, 331, 391), ink, 4);
  path(c, 'M715 293Q731 274 770 278V352Q734 359 711 332Z', metal(c, 270, 350), ink, 6);
  oval(c, 770, 315, 22, 38, '#864531', ink, 4);
  oval(c, 774, 315, 17, 33, '#E89D34', '#ffd487', 3);
  oval(c, 782, 315, 15, 29, grad(c, 784, 289, 778, 340, '#fff196', '#fffde8', '#ffe782'));
  oval(c, 784, 315, 10, 21, '#fffff4');
  glow(c, 781, 315, 51, '#fff897', 0.41);
  glint(c, 784, 305, 23);
  path(c, 'M719 299Q725 285 744 285M723 358L742 361', null, pearl, 4);
  path(c, 'M728 311L745 308M727 322L744 320', null, '#53333b', 4);
}

function wing(c, color) {
  const outline = 'M367 349C347 321 277 337 212 377Q173 402 105 424Q211 491 314 442C352 422 389 374 367 349Z';
  path(
    c,
    outline,
    grad(
      c,
      228,
      358,
      274,
      472,
      sky,
      mix(color, '#ffffbb', 0.53),
      color,
      mix(color, '#873442', 0.59),
      '#512031',
      '#162035',
    ),
    ink,
    6,
  );
  clip(c, outline, () => {
    path(c, 'M91 422C205 430 280 393 367 361Q347 401 298 430Q222 471 91 436Z', '#77323636');
    for (const d of [
      'M120 426Q251 400 318 359',
      'M130 433Q243 429 318 370',
      'M156 446Q252 443 322 379',
      'M186 456Q267 455 326 386',
    ]) {
      path(c, d, null, '#5527339b', 4);
      c.save();
      c.translate(0, -3);
      path(c, d, null, '#ffee9380', 2);
      c.restore();
    }
    path(c, 'M218 376Q184 415 199 483L185 476Q163 419 204 379Z', cream);
    path(c, 'M235 369Q196 426 220 475L210 477Q185 421 227 366Z', '#ffeea4db');
    path(c, 'M114 423Q185 402 229 370Q270 341 323 349Q275 345 211 398Q162 422 114 423Z', '#e1ffff80');
    path(c, 'M276 362Q296 350 321 351', null, pearl, 4);
  });
  path(c, 'M111 423Q168 404 217 373Q273 334 327 337', null, '#e8ffff', 4);
  dot(c, 342, 369, 38, metal(c, 332, 407), ink, 6);
  dot(c, 342, 369, 29, '#542a30', '#fff1aa', 2);
  dot(c, 342, 369, 23, grad(c, 342, 350, 342, 391, '#35cad2', '#163142', '#091529', '#32b5c5'), '#1a1021', 4);
  dot(c, 342, 369, 14, '#9cf6eb');
  dot(c, 344, 367, 8, '#ffffdf');
  glow(c, 342, 369, 28, '#aaffee', 0.41);
  glint(c, 315, 346, 8);
}

function screw(c) {
  for (const flip of [1, -1]) {
    c.save();
    c.translate(31, 299);
    c.scale(1, flip);
    path(
      c,
      'M-7 0C-10 -47 -43 -106 -14 -124Q8 -137 22 -121Q42 -86 9 0Z',
      grad(c, -19, -47, 19, -44, '#8cffff', '#fff19d', '#dda049', '#854b33', '#163149'),
      ink,
      4,
    );
    path(c, 'M-7 -16Q-15 -114 9 -114Q24 -93 20 -55Q12 -112 4 -78Q1 -68 -7 -16Z', '#a55b456e');
    path(c, 'M-21 -94Q-26 -115 -8 -121', null, '#f2ffea', 4);
    c.restore();
  }
}

function streamer(c, primary, end = false) {
  const d = end
    ? 'M0 -13Q-22 -13 -62 -22L-43 0L-70 15Q-22 8 0 13A13 13 0 0 0 0 -13Z'
    : 'M0 -13H-30A13 13 0 0 0 -30 13H0A13 13 0 0 0 0 -13Z';
  const red = primary ? '#ef402c' : '#ffc443';
  path(c, d, grad(c, 0, -13, 0, 13, primary ? '#ff8b67' : '#fff088', red, primary ? '#af1f35' : '#e85727'));
  if (end) path(c, 'M0 -13Q-22 -13 -62 -22L-43 0L-70 15Q-22 8 0 13', null, '#411428', 1.8);
  else path(c, 'M0 -13H-30M-30 13H0', null, '#411428', 1.8);
  clip(c, d, () => {
    path(c, 'M-70 -8L13 -8M-70 7L13 7', null, '#ffdfa6ae', 1.75);
    if (end) path(c, 'M-18 -14Q-22 -5 -20 17M-27 -17Q-30 -4 -28 13', null, '#ffeeb9', 4);
  });
}

export function buildSub(plate) {
  plate('screw', -4, 163, 76, 273, screw, 1.25);
  // A second plate for an edge-on propeller prevents a severe anisotropic
  // minification from reaching adjacent sprites in the texture atlas.
  plate(
    'screwEdge',
    -4,
    251,
    76,
    96,
    (c) => {
      c.save();
      c.translate(0, 299);
      c.scale(1, 0.3);
      c.translate(0, -299);
      screw(c);
      c.restore();
    },
    1.25,
    0,
  );
  plate(
    'hub',
    -5,
    270,
    70,
    58,
    (c) => {
      oval(c, 30, 299, 27, 21, metal(c, 278, 320), ink, 5);
      oval(c, 17, 299, 12, 14, '#45cde1', '#3d2c37', 3);
      oval(c, 15, 296, 7, 7, '#ecffff');
    },
    1.35,
  );
  paints.forEach((color, i) => {
    plate(
      'hull' + i,
      12,
      -4,
      762,
      548,
      (c) => {
        deck(c, color);
        shell(c, color);
        cockpit(c, color);
      },
      1.25,
    );
    plate('wing' + i, 95, 320, 294, 162, (c) => wing(c, color), 1.3);
  });
  for (const primary of [true, false]) {
    const key = primary ? 'red' : 'sun';
    plate(key, -48, -18, 66, 36, (c) => streamer(c, primary), 1.5);
    plate(key + 'End', -75, -27, 90, 47, (c) => streamer(c, primary, true), 1.5);
    plate(
      key + 'Tie',
      310,
      54,
      74,
      46,
      (c) => {
        const g = grad(
          c,
          332,
          58,
          332,
          94,
          primary ? '#ff9770' : '#fff3a7',
          primary ? '#ed352f' : '#ffae28',
          primary ? '#911629' : '#c8482b',
        );
        path(c, 'M325 63L372 70Q378 82 371 89L327 91Q315 72 325 63Z', g, bronze, 4);
        dot(c, 329, 75, 15, g, bronze, 3);
        path(c, 'M323 72Q327 65 332 68M344 72L366 75', null, '#fff2b0', 2.5);
      },
      1.5,
    );
  }
  buildPilot(plate);
  plate('dome', 371, 100, 468, 380, dome, 1.4, 0.21);
  plate(
    'lamp',
    711,
    241,
    150,
    150,
    (c) => {
      glow(c, 782, 315, 70, '#ffb72a', 0.42);
      glow(c, 784, 313, 47, '#ffffc2', 0.73);
      glint(c, 791, 307, 30);
    },
    1,
    0,
  );
}

function propeller(part, t, alpha) {
  const size = 0.15 + 0.85 * Math.abs(Math.cos(t));
  if (size < 0.47) part('screwEdge', 31, 299, 0, 1, size / 0.3, alpha);
  else part('screw', 31, 299, 0, 1, size, alpha);
}

export function drawSub(draw, x, y, width, t, { paint = 0, facing = 1, tilt = 0, thrust = 0 } = {}) {
  const part = rig(draw, x, y, width / 800, 450, 297, facing, tilt);
  propeller(part, t * 5.7, 1 - thrust * 0.64);
  if (thrust > 0.01) propeller(part, t * 24.8, thrust * 0.85);
  const index = Number.isInteger(paint) && paints[paint] ? paint : 0;
  part('hull' + index);
  part('hub');
  showPilot(part, t, thrust, tilt);
  part('dome');
  part(
    'wing' + index,
    342,
    369,
    0.07 * Math.sin(t * 2.8) - 0.1 * tilt + 0.07 * thrust,
    1,
    0.95 + 0.05 * Math.sin(t * 3.25 + 0.8),
  );
  // A chain of rigid sections gives the ribbon a travelling wave even at rest.
  const key = index === 2 || index === 3 ? 'sun' : 'red';
  let rx = 331,
    ry = 75;
  for (let i = 0; i < 8; i++) {
    const a =
      Math.sin(t * 4.5 - i * 0.85 + 0.44) * (0.18 + 0.02 * i + thrust * 0.08) +
      0.16 * Math.cos(t * 2.4 - i * 0.32) -
      0.17 +
      0.14 * thrust;
    part(i === 7 ? key + 'End' : key, 0, 0, a, 1, 1, 1, rx, ry);
    rx -= Math.cos(a) * 30;
    ry -= Math.sin(a) * 30;
  }
  part(key + 'Tie');
  part('lamp', 782, 315, 0, 1, 1, 0.34 + 0.07 * Math.cos(t * 8) + 0.36 * thrust);
}
