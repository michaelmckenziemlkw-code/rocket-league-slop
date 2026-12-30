import { path, dot, oval, grad, halo, glow, clip } from './actors/paint.js';
import { TAU, random } from '../../shared/math.js';
import { pose, sides, line, star, split, weather, fronds, fringe, plinth } from './landmarks-relief.js';

const ink = '#220d27',
  iron = '#42203a',
  shale = '#653045',
  copper = '#ac5050';
const glimmer = '#f79461',
  heat = '#f35421',
  gold = '#ffcb79';
const metal = (c, x, u) => grad(c, x, 0, u, 0, iron, '#86393e', '#d27354', '#873847', shale, ink);
const ember = (c, y, v) => grad(c, 0, y, 0, v, '#9b2539', '#f24122', '#ffc756');

function link(c, x, y, angle, narrow) {
  pose(c, x, y, angle, 1, 1, () => {
    const r = narrow ? 2 : 6;
    oval(c, 0, 0, r, 12, null, ink, 6);
    oval(c, 0, 0, r, 12, null, '#8e4a4b', 2.4);
    line(c, 'M' + -r + ' -7V-2', glimmer, 1.8);
  });
}

function chain(c, x, y, u, v, sag, count) {
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = Math.atan2(v - y + 4 * sag * (1 - 2 * t), u - x) - Math.PI / 2;
    link(c, x + (u - x) * t, y + (v - y) * t + 4 * t * (1 - t) * sag, angle, i % 2);
  }
}

function chimney(c, side) {
  const part =
    side < 0 ? 'M-41 -4L-32 -54L-4 -65L9 -31L15 -36L26 -49L40 -43L46 -9' : 'M-43 -4L-32 -124L32 -124L43 -4';
  const pipe = part + 'L57 324H-59Z';
  path(c, pipe, metal(c, -54, 47), ink, 6);
  line(c, part, '#e68860', 3.3);
  for (const x of [-21, 0, 21]) {
    path(c, `M${x - 6} 138V53l6 -16 6 16v85Z`, ember(c, 50, 148), ink, 5);
    line(c, `M${x + 4} 53V127`, glimmer, 1.6);
  }
  path(c, 'M-41 233L-15 158L-24 297L-49 283Z', iron);
  if (side > 0) {
    for (let i = 0; i < 5; i++) {
      line(c, `M-38 ${-119 + 18 * i}H37`, iron, 7);
      line(c, `M-37 ${-122 + 18 * i}H36`, copper, 2.4);
    }
    oval(c, 0, -125, 36, 9, '#902535', glimmer, 4);
    oval(c, 0, -124, 24, 4, '#ffb354');
    glow(c, 0, -131, 72, heat, 0.52);
  } else split(c, 10, -33, 1.01, 49, 781);
  for (const y of [0, 20, 155, 192]) {
    line(c, `M-53 ${y}H51`, ink, 18);
    line(c, `M-53 ${y}H51`, shale, 10);
    line(c, `M-51 ${y - 6}H50`, copper, 3.8);
    for (let j = -2; j <= 2; j++) dot(c, 21 * j, y, 2.8, glimmer, ink, 1.8);
  }
  weather(c, pipe, -55, -132, 109, 343, 712 + side, 270);
  fringe(c, -49, 151, 64, 578 + side, ink, '#bb5a53', 5);
  split(c, -30, 161, 1.42, 109, 413 + side, true);
  fronds(c, -33, -7, 44, -0.05, ink, shale, copper, 453 + side, 5);
}

function wheel(c) {
  pose(c, 320, 215, 0, 1, 1, () => {
    for (let i = 0; i < 24; i++) {
      if (i === 2 || i === 20) continue;
      pose(c, 0, 0, (TAU * i) / 24, 1, 1, () => {
        path(c, 'M-21 -156L-16 -189L14 -189L22 -156Z', metal(c, -21, 22), ink, 5);
        line(c, 'M-15 -187H9', '#ee9360', 3.5);
        dot(c, 0, -175, 3.8, iron);
      });
    }
    dot(c, 0, 0, 162, halo(c, 0, 0, 166, ink, '#72223a', '#c44831', '#602335'), ink, 9);
    dot(c, 0, 0, 154, null, glimmer, 3.5);
    dot(c, 0, 0, 128, null, iron, 14);
    for (let i = 0; i < 48; i++) {
      pose(c, 0, 0, (i * TAU) / 48, 1, 1, () => {
        line(c, 'M0 -148L0 -135', i % 3 ? iron : gold, i % 3 ? 3 : 6);
        path(c, 'M-10 -119L0 -86L10 -119Z', '#e85e35');
      });
    }
    split(c, 46, -154, 2.05, 78, 691, true);
  });
}

function tusk(c, side) {
  const broken =
    side < 0 ? 'Q230 135 205 66L196 80L177 69L181 98L162 90Q156 133 102 161' : 'Q229 88 168 17Q187 95 102 161';
  const horn = 'M89 262Q167 247 195 181' + broken + 'Z';
  path(c, horn, grad(c, 205, 225, 129, 73, ink, '#843445', '#bc6754', '#eda467', '#ad5650'), ink, 6);
  clip(c, horn, () => {
    line(c, 'M180 31Q220 104 169 183Q144 221 112 238', copper, 8);
    line(c, 'M175 49Q195 119 125 181', gold, 5);
    for (let i = 0; i < 6; i++) {
      pose(c, 176 - i * 4, 63 + i * 23, -0.24 + i * 0.23, 1, 1, () => {
        line(c, 'M-87 -11Q-14 3 55 -18', iron, 7.4);
        line(c, 'M-88 -10Q-15 5 55 -16', glimmer, 2.3);
      });
    }
    split(c, 138, 133, 0.99, 77, 592 + side);
  });
  weather(c, horn, 107, 39, 103, 170, 59 + side, 164);
}

function scales(c, side) {
  const slab = 'M57 239L180 180L219 209L205 261L222 317L194 388L182 488L58 464Z';
  path(c, slab, grad(c, 95, 257, 220, 350, iron, '#954452', iron), ink, 6);
  for (let i = 0; i < 4; i++) {
    pose(c, 0, 467 - i * 54, -0.07 * i, 1, 1, () => {
      const p = 'M84 -54L202 -80L178 -21L100 15Z';
      path(c, p, grad(c, 140, -68, 158, 22, '#cd6556', '#763044', '#311433'), ink, 5);
      line(c, 'M100 -48L190 -75L181 -61', glimmer, 3.5);
      path(c, 'M120 -28L169 -52L152 -24Z', ink);
      weather(c, p, 75, -74, 103, 80, 400 + i * 11 + side, 125);
    });
  }
  split(c, 192, 253, 1.93, 121, 378 + side, true);
}

function brow(c, side) {
  const temple = 'M0 113L56 97L70 122L113 132L170 125L185 153L161 169L184 185L177 227L113 295L52 318H0Z';
  path(c, temple, grad(c, 129, 109, 26, 307, '#bb594c', '#893942', '#46223d', ink));
  line(c, 'M0 113L56 97L70 122L113 132L170 125L185 153L161 169L184 185L177 227', ink, 6);
  line(c, 'M3 116L52 102L66 130L111 139L162 132', '#e3795d', 4);
  path(c, 'M42 163L160 147L143 174L53 208Z', iron, ink, 4.5);
  line(c, 'M61 176L122 164L75 184', copper, 4.2);
  weather(c, temple, 11, 101, 155, 202, 725 + side, 405);
  const orbit = 'M28 247Q116 192 155 206L131 265L74 286L43 280Z';
  path(c, orbit, halo(c, 90, 246, 57, '#ad3d39', '#7a263e', ink), ink, 5);
  const eye = 'M47 246Q87 211 135 224Q91 255 47 246Z';
  glow(c, 99, 235, 65, '#ef4e25', 0.62);
  path(c, eye, ember(c, 223, 248), ink, 3.5);
  line(c, 'M57 241Q86 227 122 225', gold, 3.6);
  const brow = 'M25 219Q57 203 174 172L165 204L123 215Q84 212 36 246Z';
  path(c, brow, grad(c, 79, 192, 94, 229, '#da6753', shale), ink, 6);
  line(c, 'M37 220L144 185', glimmer, 3.6);
  const cheek = 'M49 276Q113 284 148 228L166 235L143 302L63 327Z';
  path(c, cheek, grad(c, 94, 254, 127, 310, '#ca5952', iron), ink, 6);
  path(c, 'M77 298L144 263L134 289Z', ink);
  line(c, 'M56 278Q114 284 149 231', copper, 6);
  split(c, 138, 138, 2.07, side < 0 ? 82 : 68, 500 + side, side < 0);
}

function gate(c) {
  const gateway = 'M195 511Q181 331 229 304L320 274L408 304Q454 332 445 510Z';
  path(c, gateway, grad(c, 212, 296, 373, 430, copper, shale, iron), ink, 7);
  path(
    c,
    'M211 497V374Q231 318 320 318Q411 318 429 377V497Z',
    halo(c, 320, 458, 136, '#ffca65', '#fd7525', '#a82830', '#471131', ink),
    ink,
    8,
  );
  for (let i = -2; i <= 2; i++) {
    const u = 320 + i * 28;
    line(c, `M${u} 326L${u} 468`, '#1f0c2696', 6);
    line(c, `M${u + 4} 339L${u + 4} 454`, '#ea613eac', 2);
  }
  for (const y of [369, 401]) line(c, `M223 ${y}H417`, '#30102bdd', 7);
  sides(c, 320, (side) => {
    const jamb = 'M83 325L123 343L145 468H84Z';
    path(c, jamb, metal(c, 80, 140), ink, 5);
    const fang = 'M81 326L123 319Q111 401 66 431Q89 365 81 326Z';
    path(c, fang, grad(c, 82, 321, 105, 412, shale, copper, glimmer, gold), ink, 5.3);
    line(c, 'M88 351Q87 391 70 427', gold, 3.3);
    weather(c, fang, 65, 344, 44, 74, 346 + side, 64);
    split(c, 124, 353, 1.38, 88, 717 + side);
  });
  const nose =
    'M283 237L320 202L357 237L351 272L405 291L423 338L382 351L320 333L256 351L217 338L235 291L289 272Z';
  path(c, nose, grad(c, 292, 220, 334, 342, copper, '#86354c', iron), ink, 6);
  weather(c, nose, 231, 246, 169, 100, 218, 285);
  sides(c, 320, () => {
    path(c, 'M0 217L26 253L17 272L27 295L0 308Z', copper, iron, 3);
    path(c, 'M32 308L68 293L82 307L73 326L37 323Z', ink);
    line(c, 'M34 306L68 291L84 304', glimmer, 3);
    path(c, 'M41 315L66 304L69 314Z', heat);
    line(c, 'M0 332L62 349L98 337', copper, 3);
  });
  dot(c, 320, 172, 54, iron, ink, 6);
  dot(c, 320, 172, 46, halo(c, 320, 166, 50, heat, '#7f2436', ink), glimmer, 3.9);
  star(c, 320, 172, 40, glimmer, 12, 0.5);
  dot(c, 320, 172, 16, '#ffbc5d', iron, 5);
  glow(c, 320, 172, 65, heat, 0.36);
}

function stairs(c) {
  path(
    c,
    'M36 618L44 462L135 461L320 527L504 452L598 483L608 632Z',
    grad(c, 0, 462, 0, 606, iron, ink),
    ink,
    6,
  );
  for (let i = 0; i < 6; i++) {
    const w = 112 + i * 23,
      y = 462 + i * 14;
    const step = `M${320 - w} ${y}h${2 * w}v16H${320 - w}Z`;
    path(c, step, grad(c, 0, y, 0, y + 14, copper, shale, iron), ink, 3);
    for (let j = 0; j < 4; j++) line(c, `M${320 - w + 17 + j * 50} ${y}v14`, iron, 2.4);
    const pool = 27 + i * 8;
    oval(c, 320, y + 3, pool + 8, 4, glimmer);
    path(c, `M${320 - pool} ${y + 4}h${pool * 2}l8 13h${-2 * pool - 16}Z`, ember(c, y, y + 17));
  }
  glow(c, 320, 460, 121, '#ff6428', 0.51);
  const r = random(366);
  for (let i = 0; i < 134; i++) {
    const u = r(257, 381),
      v = r(365, 528);
    dot(c, u, v, r(0.3, 2.1), i % 3 ? gold : heat);
  }
}

export function forge(c) {
  wheel(c);
  sides(c, 320, (side) => {
    pose(c, 243, side > 0 ? 297 : 243, 0.06, 0.87, 0.96, () => chimney(c, side));
    chain(c, 146, 126, 262, side > 0 ? 293 : 243, 12, 11);
    tusk(c, side);
    scales(c, side);
    brow(c, side);
    chain(c, 174, 320, 243, side > 0 ? 352 : 313, 52, 8);
  });
  gate(c);
  stairs(c);
  plinth(c, 554, ink, iron, copper, 957);
  fronds(c, 506, 552, 94, 0.47, ink, '#7f324b', '#fb704f', 425, 14);
  fronds(c, 104, 550, 132, -0.29, ink, shale, '#d26552', 92, 12);
  fronds(c, 399, 591, 59, 0.6, ink, iron, '#b8544c', 465, 7);
}
