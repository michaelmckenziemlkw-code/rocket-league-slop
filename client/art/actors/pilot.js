import { ink, cream, path, oval, dot, grad, halo, clip, glint, glow } from './paint.js';

// The crew has only one seat. The little pup leans into the helm at speed.
function goggles(c, x, y, r, angle, squash = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(squash, 1);
  dot(c, 0, 4, r + 4, '#371f22', '#151929', 3);
  dot(c, 0, 0, r + 2, grad(c, 0, -r, 0, r, '#fff1aa', '#d28a43', '#754337', '#e3b46d'), ink, 3);
  dot(
    c,
    0,
    0,
    r - 5,
    grad(c, -14, -24, 10, 26, '#d4ffff', '#389eae', '#103442', '#0a1526', '#53b5cf'),
    '#512a24',
    3,
  );
  path(c, 'M-17 1Q-13 -21 10 -16Q-2 -8 -17 1Z', '#d4ffffa0');
  oval(c, -8, -9, 7, 3.2, '#fffce9', null, 0, -0.5);
  dot(c, 2, -13, 2.5, '#d5ffff');
  c.restore();
}

function pup(c) {
  // Seat, oilskin, brass zip and scarf.
  path(
    c,
    'M484 398Q441 369 440 319C439 287 486 283 505 312L534 396Z',
    grad(c, 451, 303, 482, 358, '#c78c66', '#422433', '#0f1a2c'),
    ink,
    6,
  );
  path(c, 'M447 341Q447 298 465 305', null, '#ffc281', 4);
  path(
    c,
    'M500 426Q472 357 541 347L597 349Q644 361 640 426Q584 462 500 426',
    grad(c, 516, 353, 544, 448, '#ffb444', '#e86128', '#713737', '#24253b'),
    ink,
    6,
  );
  path(c, 'M573 369L580 442M583 371L590 448', null, '#411f26', 6);
  path(c, 'M577 367L585 445', null, '#efa14d', 4);
  for (const x of [560, 609]) {
    for (let y = 389; y < 435; y += 16) dot(c, x + 0.08 * (y - 389), y, 4.5, '#ebbb69', '#69302d', 1.8);
  }
  path(
    c,
    'M516 342C490 311 454 324 440 351Q465 334 464 361Q485 344 515 362Z',
    grad(c, 476, 323, 467, 359, '#ffaa69', '#e84732', '#831d34'),
    '#521d2b',
    4,
  );
  path(
    c,
    'M514 323Q568 352 625 327Q652 342 632 358Q582 385 509 365Q482 353 514 323Z',
    grad(c, 568, 349, 569, 373, '#8e1628', '#ff6941', '#b31c2d'),
    '#431928',
    5,
  );
  path(c, 'M511 350Q537 367 588 366M605 363Q613 363 626 355', null, '#ffb872', 3);
  // Leather cap and sea-otter ears. The open face is a single luminous shape.
  path(
    c,
    'M487 298C428 159 596 104 650 196Q677 225 653 283L518 324Z',
    grad(c, 495, 165, 537, 272, '#fbba64', '#b3572b', '#552733', '#2b1f29'),
    ink,
    6,
  );
  path(c, 'M495 222C491 186 533 155 569 164M505 222C517 177 539 166 577 166', null, '#ffd885', 3);
  path(c, 'M562 166Q610 168 623 205', null, '#ffcb81', 4);
  oval(c, 633, 203, 24, 23, '#fee4b4', '#45272a', 5);
  dot(c, 636, 203, 12, '#be7260');
  const cheeks = path(
    c,
    'M504 266C494 245 512 198 558 200Q587 199 604 215Q640 196 657 232Q669 251 663 265C694 310 641 354 581 351C510 352 467 307 504 266',
    halo(c, 601, 243, 125, '#fffbe6', '#fff1cf', '#f7d8ac', '#d89a6f', '#835949'),
    '#361e22',
    5,
  );
  clip(c, cheeks, () => {
    path(c, 'M507 296Q575 368 677 306L648 358L505 357Z', '#a85e473f');
    path(c, 'M526 248Q542 211 578 232Q605 255 633 232Q645 218 661 235L635 189L548 182Z', '#995d4642');
    glow(c, 555, 303, 23, '#fd8570', 0.68);
    glow(c, 657, 295, 18, '#fd8570', 0.7);
    path(c, 'M543 305l3 -4m5 5l3 -5m101 -7l2 -3m4 3l2 -3', null, '#c4513bb3', 2);
    path(c, 'M545 268q7 -8 15 -7M637 250q7 -2 12 4', null, '#643425', 4);
    oval(c, 612, 303, 41, 22, '#fff6dd');
    oval(c, 602, 299, 26, 22, '#fff8dd');
    oval(c, 626, 297, 23, 21, '#fff8dd');
    path(c, 'M595 304q12 11 19 -6q10 12 19 -2', null, '#4e2525', 3.5);
    path(c, 'M602 290C599 281 624 279 624 287Q618 303 602 290', '#301d25');
    oval(c, 610, 286, 4, 1.7, '#ac7863');
    for (const x of [587, 596, 630, 637]) dot(c, x, x % 2 ? 300 : 293, 1.6, '#aa7464');
  });
  path(
    c,
    'M488 224C461 258 468 334 506 340Q537 345 531 312Q505 269 534 222Z',
    grad(c, 482, 216, 520, 325, '#a35b36', '#5a3031', '#241827'),
    ink,
    5,
  );
  oval(c, 489, 232, 26, 25, '#ffd597', '#341e22', 5);
  oval(c, 490, 233, 16, 14, '#c56350');
  // Earpiece, buckles, amber bridge.
  dot(c, 492, 285, 33, grad(c, 485, 256, 502, 313, '#fff8b6', '#ca7844', '#542630'), '#1b1b2d', 5);
  dot(c, 492, 285, 23, '#48303b', '#e7aa62', 2);
  dot(c, 492, 285, 16, grad(c, 492, 269, 492, 301, '#ed9864', '#9d422d', '#633032'));
  dot(c, 492, 285, 5, '#ffe297');
  path(c, 'M474 283Q456 261 473 229Q498 209 554 215', null, '#361a25', 12);
  path(c, 'M473 272Q461 259 474 230Q510 207 551 215', null, '#eb9859', 5);
  path(c, 'M572 196Q592 186 619 192', null, '#361d21', 16);
  path(c, 'M572 194Q593 184 619 190', null, '#ffc76b', 8);
  goggles(c, 566, 199, 27, -0.23);
  goggles(c, 624, 191, 26, -0.12, 0.8);
  glint(c, 543, 182, 10);
  // Helm and paws.
  path(c, 'M665 396L689 319', null, '#152638', 16);
  path(c, 'M664 396L687 319', null, '#b67745', 7);
  path(c, 'M663 396L686 319', null, '#ffdf95', 3);
  dot(c, 687, 319, 12, '#e34b32', '#3c2935', 4);
  oval(c, 682, 315, 4, 3, cream);
  path(
    c,
    'M687 389Q683 367 661 351Q639 349 637 379Q659 398 687 389',
    grad(c, 660, 356, 659, 391, '#fff9d6', '#c4825d'),
    '#381f22',
    5,
  );
  path(
    c,
    'M491 416Q490 360 526 363Q544 365 551 376L596 367L618 395Q540 475 491 416',
    grad(c, 519, 370, 537, 430, '#ffce67', '#e95f25', '#80352f', '#40253a'),
    '#311e2e',
    6,
  );
  path(c, 'M508 382Q514 368 533 376M556 381L572 377', null, cream, 4);
  path(c, 'M574 375l15 30', null, '#78382a', 4);
  path(c, 'M577 370l17 32', null, '#efac47', 5);
  path(
    c,
    'M590 372Q616 344 631 364Q649 384 609 401Q594 410 590 372',
    grad(c, 604, 361, 622, 400, '#fffadd', '#eca86f', '#855048'),
    '#43232a',
    4,
  );
  path(c, 'M625 367l-3 5M633 372l-3 4', null, '#bc7756', 2.5);
}

export function buildPilot(plate) {
  plate('pup', 423, 144, 294, 335, pup, 1.45);
  plate(
    'eyes',
    549,
    250,
    116,
    55,
    (c) => {
      for (const [x, y, r] of [
        [568, 279, 9.5],
        [645, 272, 8],
      ]) {
        oval(c, x, y, r, 12, grad(c, x, y - 10, x, y + 12, '#140f1c', '#281724', '#863e22'), '#36191f', 2.3);
        dot(c, x + 2, y - 4.5, 3.5, '#ffffed');
        dot(c, x - 3.5, y + 4.5, 1.5, '#fcce8d');
      }
    },
    1.45,
    0.15,
  );
  plate(
    'nap',
    549,
    250,
    116,
    55,
    (c) => {
      path(c, 'M558 279Q568 287 578 279M636 272Q645 278 653 272', null, '#401926', 4.5);
    },
    1.45,
    0.15,
  );
}

export function showPilot(part, t, thrust, tilt) {
  const blink = Math.min(1, Math.max(0, Math.abs(((t + 0.14 * Math.sin(t * 3)) % 4.83) - 3.5) * 13 - 0.24));
  const bob = Math.sin(t * 2.3) * 2 - 3 * tilt + thrust * 1.5 * Math.sin(30 * t);
  const lean = 0.025 * Math.sin(t * 1.4) + 0.045 * thrust - 0.14 * tilt;
  part('pup', 576, 405, lean, 1, 1, 1, 0, bob);
  // The eye layer has its own blinking axis. Preserve the head's rotation pivot.
  const lid = 0.56 + 0.44 * blink;
  if (blink > 0)
    part(
      'eyes',
      576,
      405,
      lean,
      1,
      lid,
      blink,
      130 * (1 - lid) * Math.sin(lean),
      bob - 130 * (1 - lid) * Math.cos(lean),
    );
  if (blink < 1) part('nap', 576, 405, lean, 1, 1, 1 - blink, 0, bob);
}
