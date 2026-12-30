import { random, TAU } from '../../shared/math.js';
import { grad, halo, path, oval, clip, dot, glint, glow } from './actors/paint.js';
const gold = '#ffe49a',
  blue = '#78e5f4',
  pale = '#fff9ce',
  ink = '#082b49';
function speckle(c, r, w, h, count, scale = 1) {
  for (let i = 0; i < count; i++) {
    const sz = r(0.5, 2.1) * scale;
    c.fillStyle = r() < 0.5 ? '#b0efff24' : '#05092526';
    c.fillRect(r(0, w), r(0, h), sz, sz * 0.82);
  }
}
function gem(c, x, y, size, fill) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  path(c, 'M0 -1.6 Q.1 -.32 .81 0Q.1 .28 0 1.6Q-.14 .26 -.84 0Q-.08 -.35 0 -1.6', fill);
  c.restore();
}
function flukes(c, r) {
  const tail = path(
    c,
    'M1150 236 Q1210 249 1254 213 C1306 167 1303 60 1460 26 Q1427 62 1423 106 Q1411 184 1311 244 Q1451 223 1537 389 Q1457 348 1375 345 Q1287 345 1236 278 L1169 267Z',
    grad(c, 1340, 20, 1327, 398, '#98fff5', '#259dc3', '#0e4b7f', '#0a315a', '#027893'),
    ink,
    3,
  );
  clip(c, tail, () => {
    path(
      c,
      'M1263 252 Q1365 172 1439 45 Q1410 189 1314 247 Q1440 218 1537 388 Q1396 284 1274 260Z',
      '#04274091',
    );
    path(c, 'M1225 264 C1330 167 1321 53 1465 28 Q1367 99 1336 170 Q1308 223 1225 264', '#a5ffef73');
    for (let i = 0; i < 13; i++) {
      const u = i / 12;
      path(
        c,
        `M1240 259 Q${1357 - u * 54} ${266 - u * 118} ${1508 - u * 70} ${395 - u * 46}`,
        null,
        '#58b8d845',
        2,
      );
      path(
        c,
        `M1230 253 Q${1367 + u * 90} ${201 - u * 86} ${1478 - u * 124} ${-5 + u * 30}`,
        null,
        '#c7ffff38',
        1.8,
      );
    }
    for (let i = 0; i < 125; i++) dot(c, r(1275, 1510), r(28, 391), r(1, 4), '#d0ffed7d');
    path(c, 'M1208 242 Q1251 242 1294 147 T1446 24 M1320 246 Q1439 219 1536 387', null, blue, 8);
  });
}
function whaleBody(c) {
  const r = random(173632);
  flukes(c, r);
  path(
    c,
    'M712 157 C825 160 851 48 981 74 C927 88 916 148 921 187Z',
    grad(c, 862, 64, 862, 171, '#50f3ed', '#10639a', '#04345f'),
    ink,
    2,
  );
  path(c, 'M799 131 Q896 56 974 73 Q885 86 860 160Z', '#8dffff56');
  const back =
    'M32 291 C21 253 69 190 135 151 C248 82 456 61 636 107 C779 138 812 135 882 162 C1068 222 1148 262 1256 211 Q1248 247 1281 283 C1085 249 943 348 746 408 C489 491 183 471 68 386 Q19 352 32 291Z';
  const skin = path(
    c,
    back,
    grad(
      c,
      477,
      69,
      534,
      458,
      '#abfff8',
      [0.084, '#48ceee'],
      [0.235, '#167abe'],
      [0.5, '#123b7e'],
      [0.76, '#152c60'],
      '#123557',
    ),
    ink,
    4,
  );
  clip(c, skin, () => {
    glow(c, 309, 170, 269, '#4bdef7', 0.36);
    glow(c, 772, 286, 267, '#33389e', 0.43);
    path(c, 'M32 204 Q262 -18 774 111 T1291 232 Q1037 268 859 200 Q446 15 32 204', '#bcfffc30');
    path(
      c,
      'M12 291 C201 226 339 349 650 240 C861 183 1050 305 1215 242 C1048 285 1047 359 723 477 L44 491Z',
      '#1419475c',
    );
    for (let i = 0; i < 51; i++) {
      const x = r(19, 1220),
        y = r(110, 324);
      c.globalAlpha = r(0.05, 0.21);
      oval(c, x, y, r(6, 123), r(2, 16), r() > 0.4 ? '#5ea0f2' : '#071e48', null, 0, r(-0.21, 0.31));
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 1500; i++) {
      const x = r(30, 1240),
        y = r(76, 412);
      const v = r() ** 5;
      oval(c, x, y, 0.47 + v * 3.1, 0.42 + v * 2.7, r() > 0.18 ? '#aaf4ff46' : '#eafffeaf');
    }
    for (let i = 0; i < 27; i++) {
      const x = r(65, 1183),
        y = r(118, 326);
      glow(c, x, y, r(20, 46), '#3ed8fe', 0.28);
      glint(c, x, y, r(3, 10), '#c6fff7');
    }
    // The travelling constellation follows the back into the tail.
    const line = [
      [135, 207],
      [223, 147],
      [315, 161],
      [400, 124],
      [468, 166],
      [591, 156],
      [674, 216],
      [721, 188],
      [776, 222],
      [855, 189],
      [941, 235],
      [1013, 233],
      [1094, 257],
      [1183, 256],
    ];
    c.beginPath();
    for (const [x, y] of line) c.lineTo(x, y);
    c.strokeStyle = '#ffeca788';
    c.lineWidth = 1.6;
    c.stroke();
    for (const [x, y] of line) {
      glow(c, x, y, 23, '#ffe68f', 0.63);
      gem(c, x, y, r(4, 9), pale);
      if (x === 315 || x === 591 || x === 855) {
        dot(c, x, y, 16, null, gold, 1.3);
        gem(c, x, y, 19, '#fff6b8');
        for (let i = 0; i < 14; i++)
          dot(c, x + Math.cos((i * TAU) / 14) * 22, y + Math.sin((i * TAU) / 14) * 22, 1.2, pale);
      }
    }
    for (let i = 0; i < 2; i++) path(c, back, null, i ? '#c6ffff' : '#76eeeca3', i ? 7 : 22);
    for (let i = 0; i < 8; i++) {
      const k = i * 9;
      path(
        c,
        `M553 ${353 + k} C705 ${182 + k * 1.1} 772 ${336 + k} 1112 ${263 + k * 0.3}`,
        null,
        i % 4 === 0 ? '#84f6ff5e' : '#47a6c944',
        i % 4 === 0 ? 3.5 : 2,
      );
    }
    const belly = path(
      c,
      'M1 284 C87 334 207 386 323 349 Q350 345 393 361 C594 420 691 331 828 334 C973 336 1101 242 1262 264 L1327 277 L1187 501 L198 503 L1 402Z',
      grad(c, 114, 293, 145, 466, '#fffbd9', '#bcf2ef', '#67bacf', '#2f6d9d', '#132e59'),
    );
    clip(c, belly, () => {
      for (let i = 0; i < 21; i++) {
        const a = 26 + i * 32;
        const curve = `M${a} 294 Q${a + 41} 466 ${a * 1.18 + 240} ${449 + i * 4}`;
        c.translate(-3, 4);
        path(c, curve, null, '#0557846b', 5.5);
        c.translate(3, -4);
        path(c, curve, null, '#e1fff67a', 3);
      }
      path(c, 'M17 271 Q151 370 320 344 C549 354 534 424 791 341 L850 409 L4 522Z', '#b5ffff23');
    });
    path(c, 'M23 284 Q153 370 318 349 Q350 343 371 336 Q352 359 318 360 Q152 388 22 303Z', '#06294b');
    path(c, 'M36 304 Q187 391 343 355', null, '#fff2cb', 4.5);
    path(c, 'M45 278 Q157 326 207 332 Q120 338 45 278Z', '#65def7');
    for (let i = 0; i < 39; i++) {
      const x = r(44, 280),
        y = 285 + Math.sin((x - 48) / 140) * 35 - r(0, 39);
      const sz = r(1.6, 5.1);
      dot(c, x, y, sz, '#062f66a1');
      dot(c, x - 1, y - 2, sz * 0.95, '#78b3cf');
    }
    speckle(c, r, 1300, 469, 22000, 1.15);
    // Crescent on the forehead and thin gold gill filigree.
    path(c, 'M201 184 A42 42 0 1 0 251 228 Q173 251 201 184Z', '#ffdf8d');
    gem(c, 219, 210, 10, pale);
    path(
      c,
      'M428 290 C509 302 556 209 497 201 C451 194 451 267 498 253 Q512 249 512 236 M426 303 C540 314 624 167 659 257 Q667 288 626 280 C587 273 632 241 631 266 M468 312 Q579 290 582 238',
      null,
      '#5ed8f08c',
      2.4,
    );
    for (let i = 0; i < 16; i++) {
      const x = 399 + i * 15,
        y = 308 + Math.sin(0.067 + i * 0.185) * 19;
      dot(c, x, y, Math.sin(0.2 * i) * 3 + 1, '#a2ffe5');
    }
  });
  path(c, 'M40 265 Q127 29 631 106 C850 146 808 137 896 166', null, '#e1fff2', 4);
  // The eye reads even at a very small size.
  path(c, 'M298 293 C315 224 394 234 406 286 Q353 246 298 293Z', '#0a2756');
  path(c, 'M298 280 C317 239 351 233 393 256 Q339 240 298 280Z', '#88e7ec');
  path(c, 'M278 305 C308 254 379 270 395 306 C383 336 312 346 278 305Z', '#092745');
  path(c, 'M288 302 Q340 266 383 301 Q337 359 288 302Z', '#baeeeb');
  oval(c, 334, 300, 30, 28, grad(c, 327, 270, 334, 328, '#ffd978', '#c97945', '#f9b845', '#fffed7'), ink, 4);
  dot(c, 331, 296, 22, '#061e43');
  dot(c, 320, 284, 8, '#ffffee');
  dot(c, 344, 308, 3.8, '#c2fff5');
  path(c, 'M284 309 C314 270 356 264 407 304 C377 249 305 263 284 309Z', '#101d44');
  path(c, 'M303 318 Q342 351 395 302 Q359 361 303 318Z', '#81e6e2');
  for (const [x, y, r] of [
    [390, 332, 4],
    [404, 326, 2.8],
    [418, 329, 1.7],
    [374, 343, 2],
  ])
    dot(c, x, y, r, gold);
}
function fin(c) {
  const p = path(
    c,
    'M11 59 Q31 4 114 21 C204 40 242 141 379 201 C490 249 504 249 565 342 C374 293 130 347 30 157 Q4 108 11 59Z',
    grad(c, 244, 5, 199, 314, '#2579ac', '#112c63', '#173169', '#296b9e', '#72dfee'),
    ink,
    4,
  );
  clip(c, p, () => {
    for (let i = 0; i < 9; i++) {
      const k = i * 14;
      path(
        c,
        `M6 ${61 + k} C228 ${73 + k * 1.65} 262 ${302 - k * 0.3} 580 348`,
        null,
        i % 3 === 0 ? '#81cedb7d' : '#5a8bd843',
        3.3,
      );
    }
    path(c, 'M15 102 C101 319 366 226 560 342 C352 278 38 352 15 102Z', '#94ebdf');
    path(c, 'M17 111 C100 303 298 222 513 320', null, gold, 2.6);
    const r = random(478555);
    for (let i = 0; i < 210; i++) {
      const x = r(10, 545),
        y = r(16, 310);
      dot(c, x, y, r(0.4, 3.5), '#d0fffa6b');
    }
    for (let i = 0; i < 11; i++)
      gem(c, 75 + i * 31, 87 + Math.sin(0.12 * i) * 166, i % 4 === 0 ? 10 : 4, '#eafff3');
    speckle(c, r, 565, 343, 4500);
  });
}
export function buildWhale(add) {
  for (const [id, w, h, fn] of [
    ['whale', 1550, 495, whaleBody],
    ['wing', 578, 358, fin],
  ]) {
    const s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const c = s.getContext('2d');
    c.lineJoin = c.lineCap = 'round';
    fn(c);
    add(id, s);
  }
}
export function showWhale(r, x, y, width, t, alpha = 1, tilt = -0.21) {
  const scale = width / 1550,
    cs = Math.cos(tilt) * scale,
    sn = Math.sin(tilt) * scale;
  function at(a, b) {
    return [x + a * cs - (b - 294) * sn, y + a * sn + (b - 294) * cs];
  }
  function wing(bx, by, v, a, tint) {
    const [u, j] = at(bx, by);
    const rot = tilt + a,
      ca = Math.cos(rot),
      sa = Math.sin(rot);
    r.bend(
      'wing',
      u + (ca * 253 - sa * 100) * v * scale,
      j + (sa * 253 + ca * 100) * v * scale,
      578 * v * scale,
      358 * v * scale,
      rot,
      alpha,
      scale * 42,
      3.6,
      t * 0.88,
      false,
      tint,
    );
  }
  wing(378, 375, 0.69, 0.8 + 0.17 * Math.sin(0.82 * t - 0.8), 0x6a8cba);
  const [mx, my] = at(775, 247.5);
  r.bend('whale', mx, my, width, 495 * scale, tilt, alpha, scale * 108, 4.35, t * 1.08);
  wing(480, 339, 1, 0.28 + 0.19 * Math.sin(t * 0.82), 0xffffff);
  for (const [a, b, size] of [
    [316, 156, 52],
    [593, 159, 57],
    [840, 187, 38],
  ]) {
    const dz = (a / 1550) ** 2 * 108 * Math.sin((a / 1550) * 4.35 + t * 1.08);
    const [u, j] = at(a, b + dz);
    r.draw(
      'light',
      u,
      j,
      size * scale * 4,
      size * scale * 4,
      0,
      alpha * (0.36 + 0.2 * Math.sin(t * 1.25 + a)),
      0xffd692,
      true,
    );
  }
}
