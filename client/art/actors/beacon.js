import { TAU, random, ink, cream, path, oval, dot, grad, halo, clip, glow, glint, rig } from './paint.js';

const opal = '#aeffff';
const brass = '#ffc66a';
const shade = '#49222e';
const dark = '#0b152d';
const ox = 400,
  oy = 550;

function cast(c, top, base, horizontal = false) {
  return grad(
    c,
    horizontal ? top : 0,
    horizontal ? 0 : top,
    horizontal ? base : 0,
    horizontal ? 0 : base,
    '#4b3243',
    '#d88642',
    '#ffe6a0',
    '#f3a347',
    '#ad4b2d',
    '#693032',
    '#2b192b',
    '#a76445',
  );
}

function patina(c, top, base, horizontal = false) {
  return grad(
    c,
    horizontal ? top : 0,
    horizontal ? 0 : top,
    horizontal ? base : 0,
    horizontal ? 0 : base,
    '#28384c',
    '#348b93',
    '#9cffe2',
    '#4eb59d',
    '#23646d',
    '#193147',
    '#141b32',
    '#287889',
  );
}

function tube(c, d, r, metal = true) {
  path(c, d, null, dark, r + 5);
  path(c, d, null, metal ? '#9b482e' : '#145166', r);
  c.save();
  c.translate(-r * 0.18, -r * 0.18);
  path(c, d, null, metal ? '#e8923b' : '#47b4ae', r * 0.55);
  path(c, d, null, metal ? '#fff1aa' : opal, r * 0.22);
  c.restore();
}

function stud(c, x, y, r, jewel = false) {
  dot(c, x, y, r + 2, '#291b32');
  dot(
    c,
    x,
    y,
    r,
    halo(
      c,
      x - r * 0.3,
      y - r * 0.38,
      1.52 * r,
      ...(jewel
        ? ['#ecffff', '#80f9e1', '#20809e', '#14284a', '#529da5']
        : ['#ffffd3', '#ffd477', '#de762d', '#59222e', '#ad623c']),
    ),
  );
  dot(c, x - r * 0.28, y - r * 0.38, r * 0.23, cream);
}

function sparkle(c, x, y, radius, fill, points = 8, ratio = 0.3) {
  const shape = new Path2D();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / points) * Math.PI;
    const r = i % 2 ? radius * ratio : i % 4 === 2 ? radius * 0.7 : radius;
    shape.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  shape.closePath();
  path(c, shape, fill);
}

function foundry(c, mask, left, top, w, h, count, seed) {
  clip(c, mask, () => {
    const rng = random(seed);
    for (let i = 0; i < count; i++) {
      const x = left + rng() * w;
      const y = top + rng() * h;
      const length = 1 + rng() ** 3 * 20;
      const stroke = i % 3 ? '#11273837' : '#fff9ae6b';
      if (i % 5)
        path(c, 'M' + x + ' ' + y + 'l' + length + ' ' + -length * 0.24, null, stroke, rng() * 2 + 0.6);
      else {
        const r = rng() * 3 + 0.8;
        dot(c, x, y, r, '#17314c62');
        dot(c, x, y + r * 0.63, r * 0.4, '#aaffef4b');
      }
    }
  });
}

function crown(c) {
  // A forged suspension eye. The chain passes through (400, 6).
  dot(c, 400, 6, 33, null, dark, 22);
  dot(c, 400, 6, 33, null, cast(c, -31, 51), 15);
  path(c, 'M371 5Q376 -24 406 -24', null, opal, 4);
  path(c, 'M425 24L434 23M422 30L428 31M374 -10L367 -13M371 -4L364 -7', null, '#532836', 3);
  stud(c, 372, 16, 5.5);
  stud(c, 429, -10, 5.5);
  path(c, 'M379 26L419 26L429 58L371 58Z', cast(c, 372, 431, true), dark, 6);
  path(c, 'M375 42Q401 32 425 42L457 75H343Z', patina(c, 344, 457, true), dark, 5);
  path(
    c,
    'M345 72Q401 54 455 72L449 140L352 140Z',
    grad(c, 378, 71, 423, 133, '#39162a', '#ffa933', '#fffbc9', '#ffbc38', '#8a3126'),
    dark,
    6,
  );
  for (let i = 0; i < 4; i++) {
    const x = 349 + i * 34;
    tube(c, 'M' + x + ' 70L' + x + ' 134', 10);
  }
  tube(c, 'M337 77Q399 59 463 77', 12);
  tube(c, 'M337 129Q399 113 463 129', 15);
  glow(c, 400, 99, 60, '#ffb030', 0.49);
  glint(c, 401, 90, 14);
  // A ribbed copper roof sits above the moving celestial sphere.
  const roof =
    'M103 304Q237 266 315 151Q349 115 400 123Q451 115 485 151Q563 266 697 304Q566 354 400 337Q234 354 103 304Z';
  path(
    c,
    roof,
    grad(c, 388, 121, 411, 321, '#0f253e', '#28909a', '#36aa99', '#207574', '#114056', '#092038'),
    dark,
    8,
  );
  clip(c, roof, () => {
    for (let side = 0; side < 2; side++) {
      c.save();
      c.translate(side ? 800 : 0, 0);
      c.scale(side ? -1 : 1, 1);
      path(
        c,
        'M158 304Q300 259 332 152Q313 247 277 305Z',
        grad(c, 218, 278, 315, 269, '#133451', '#286a76', '#5bcfab', '#2d9489', '#14415a'),
      );
      path(
        c,
        'M277 302Q358 244 360 142Q376 217 362 303Z',
        grad(c, 303, 252, 371, 271, '#182c48', '#357f84', '#57b294', '#13304a'),
      );
      for (let i = 0; i < 6; i++) {
        const y = 164 + i * 22;
        path(c, 'M141 ' + y + 'Q258 ' + (y + 22) + ' 400 ' + (y + 2), null, '#0f38505e', 7);
        path(c, 'M141 ' + y + 'Q258 ' + (y + 22) + ' 400 ' + (y + 2), null, '#89ede34d', 2);
      }
      tube(c, 'M321 141Q242 263 120 301', 15);
      tube(c, 'M353 139Q337 237 233 301', 12);
      tube(c, 'M378 134Q375 245 335 301', 9);
      for (const [x, y, r] of [
        [292, 219, 10],
        [327, 188, 5],
        [275, 231, 3],
        [252, 244, 6],
        [311, 258, 17],
        [341, 214, 10],
        [353, 201, 4],
      ]) {
        sparkle(c, x, y, r, '#ffdf8d');
      }
      c.restore();
    }
    path(
      c,
      'M385 132L415 132Q434 244 459 297H340Q370 244 385 132',
      grad(c, 349, 219, 457, 232, '#0b3449', '#40ab9e', '#255965', '#18293d'),
      '#4c3240',
      4,
    );
    path(c, 'M397 146L400 223L375 295M411 173L415 211', null, '#60cdbc', 4);
    sparkle(c, 400, 223, 31, '#fff5a9');
    path(c, 'M400 172L422 223L400 279L378 223Z', null, '#db974f', 3);
    dot(c, 400, 223, 7, '#fffdeb');
  });
  foundry(c, roof, 146, 143, 511, 165, 310, 81);
  path(c, 'M121 298Q227 266 306 162M335 136Q388 113 461 132M494 166Q578 273 683 300', null, opal, 5);
  // An engraved tympanum casts a shadow over the open chamber.
  const band = 'M105 295Q400 266 695 295L657 339Q400 306 143 339Z';
  path(c, band, cast(c, 274, 347), ink, 6);
  path(c, 'M129 302Q400 275 671 302L658 320Q400 293 142 320Z', '#0d2f47', '#673c3b', 3);
  for (let i = -10; i <= 10; i++) {
    const x = 400 + i * 24.9,
      y = 297 + i * i * 0.12;
    if (i % 2 === 0) sparkle(c, x, y, 8.5, '#ffcd71');
    else dot(c, x, y, 3.4, '#8eeed9');
  }
  path(c, 'M118 295Q400 261 679 295', null, '#f4ffe4', 5);
  path(c, 'M154 334Q401 309 646 334', null, '#ffa645', 3);
  // Central keystone, two flanking blue pearls.
  for (const x of [147, 653]) {
    stud(c, x, 310, 21);
    stud(c, x, 310, 13, true);
  }
  stud(c, 400, 301, 28);
  stud(c, 400, 301, 21, true);
  sparkle(c, 400, 301, 17, '#ffffdb');
  glint(c, 384, 280, 14);
}

function balcony(c) {
  // Drawn in left-side coordinates. A globe lantern is set on each balcony.
  tube(c, 'M174 485C75 550 146 423 53 481', 8);
  tube(c, 'M68 466V559Q82 605 138 601', 10, false);
  path(
    c,
    'M61 404Q35 434 30 460Q33 520 69 539Q95 511 105 461Q99 432 76 404Z',
    grad(c, 64, 413, 81, 546, '#94332f', '#ff9a22', '#ffeba0', '#ff9c24', '#70292b'),
    ink,
    6,
  );
  glow(c, 69, 474, 58, '#fff470', 0.68);
  path(c, 'M36 456Q65 439 100 455M66 431Q54 460 69 510', null, cream, 4);
  path(c, 'M34 435Q21 476 43 512M101 438Q109 474 90 516', null, dark, 7);
  path(c, 'M34 438Q21 477 44 509M99 438Q107 478 89 512', null, brass, 3.6);
  tube(c, 'M67 368Q63 402 28 451Q68 429 110 451Q82 409 67 368Z', 8);
  path(c, 'M67 371Q61 402 32 446Q68 425 104 446Q80 406 67 371Z', patina(c, 31, 104, true), ink, 3);
  tube(c, 'M35 495Q64 531 98 495Q82 545 65 544Q53 537 35 495', 9);
  stud(c, 67, 372, 10, true);
  sparkle(c, 67, 410, 12, '#ffec99');
  path(c, 'M25 600Q95 642 227 576L209 746Q81 725 25 600Z', patina(c, 22, 188, true), ink, 7);
  path(c, 'M35 618Q88 704 185 724Q135 690 35 618Z', '#0822389c');
  for (let i = 0; i < 5; i++) {
    const x = 27 + 22 * i;
    const h = Math.sin(i * 0.49) * 13;
    tube(c, 'M' + x + ' ' + (553 + h) + 'l8 62', 5);
  }
  tube(c, 'M17 552Q62 579 156 559', 10);
  tube(c, 'M23 606Q81 638 167 610', 16);
  tube(c, 'M43 634Q107 704 176 696', 7);
  for (const [x, y] of [
    [23, 553],
    [115, 566],
    [106, 654],
    [86, 641],
  ])
    stud(c, x, y, 6);
  path(c, 'M45 634Q98 658 147 637', null, opal, 3);
}

function column(c) {
  path(
    c,
    'M123 329Q197 363 225 298Q200 409 190 527Q170 729 251 779L108 763Q144 535 123 329',
    patina(c, 112, 203, true),
    ink,
    6,
  );
  path(c, 'M159 367L183 361Q149 472 169 663L131 665Q159 493 159 367', cast(c, 127, 198, true), ink, 4);
  path(c, 'M141 351L149 545M168 633L182 694M157 416Q169 405 162 457', null, '#a2ddd9', 4.5);
  for (const y of [345, 393, 553, 691, 732]) {
    const x = y === 553 ? 115 : 111;
    path(c, 'M' + x + ' ' + (y - 11) + 'q39 -9 83 0v22q-41 8 -83 0Z', cast(c, y - 14, y + 18), ink, 4.5);
    stud(c, x + 40, y, 7.5, y === 553);
  }
  tube(c, 'M169 394Q223 315 313 316M178 656Q212 735 281 748', 13);
  path(c, 'M209 366Q201 330 242 340Q212 348 209 366M218 725Q212 705 191 694Q196 722 218 725', '#db7950');
}

function casing(c) {
  // Dark rear vault, narrow edge lighting and flecks behind the glass.
  path(c, 'M147 293L654 293L690 788L108 788Z', patina(c, 107, 695, true), dark, 6);
  dot(c, ox, oy, 249, cast(c, 298, 799), dark, 6);
  dot(c, ox, oy, 237, '#132439', ink, 4);
  dot(
    c,
    ox,
    oy,
    231,
    halo(c, 393, 526, 254, '#ff9e38', '#b65627', '#5b3144', '#102f45', '#327f81', '#0c2036'),
    '#589c91',
    4,
  );
  dot(c, ox, oy, 216, null, '#b26042', 5);
  const rng = random(764);
  for (let i = 0; i < 150; i++) {
    const a = rng() * TAU,
      r = rng() * 221;
    dot(c, ox + r * Math.cos(a), oy + r * Math.sin(a), 0.5 + rng() * 3, i % 3 ? '#ffeb9477' : '#cceeffab');
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const x = ox + Math.cos(a) * 204,
      y = oy + Math.sin(a) * 204;
    sparkle(c, x, y, i % 3 ? 10 : 16, '#ffd877');
  }
  for (let side = 0; side < 2; side++) {
    c.save();
    c.translate(side ? 800 : 0, 0);
    c.scale(side ? -1 : 1, 1);
    balcony(c);
    column(c);
    c.restore();
  }
  crown(c);
}

function foot(c) {
  tube(c, 'M200 810Q232 895 149 906Q114 915 123 956Q148 988 168 957', 21);
  path(c, 'M160 886Q204 921 189 970Q207 957 225 987Q231 922 287 877Z', patina(c, 161, 259, true), dark, 6);
  path(c, 'M196 900Q210 939 205 959M249 883Q223 922 220 959', null, brass, 5);
  tube(c, 'M181 976Q210 961 236 987', 13);
  tube(c, 'M193 1002Q208 991 225 1007', 9);
  stud(c, 207, 988, 11, true);
  stud(c, 144, 941, 23);
  stud(c, 144, 941, 15, true);
  path(c, 'M138 926Q126 938 136 953M164 925Q185 963 143 975', null, cream, 3);
}

function lower(c) {
  for (let side = 0; side < 2; side++) {
    c.save();
    c.translate(side ? 800 : 0, 0);
    c.scale(side ? -1 : 1, 1);
    foot(c);
    c.restore();
  }
  const base = 'M94 742Q400 803 706 742L671 823Q624 899 515 913L472 956L328 956L284 913Q167 896 129 823Z';
  path(c, base, patina(c, 726, 984), ink, 8);
  clip(c, base, () => {
    path(
      c,
      'M137 785Q400 846 659 788L618 853Q407 945 182 851Z',
      grad(c, 137, 781, 656, 814, '#191735', '#2a7f83', '#112944', '#307f86', '#140e2a'),
      ink,
      5,
    );
    // Warm hall windows and decorative gothic tracery.
    for (let i = -5; i <= 5; i++) {
      const x = ox + 40 * i;
      const y = 836 - i * i * 0.94;
      c.save();
      c.translate(x, y);
      c.rotate(-i * 0.049);
      const window = 'M-13 30V2Q-10 -12 0 -18Q10 -12 13 2V30Z';
      path(c, window, grad(c, 0, -16, 0, 29, '#ffe97b', '#fffbbe', '#ffad45', '#b2482d'), dark, 6);
      path(c, 'M0 -14V29M-11 5H11', null, '#995627', 3);
      path(c, 'M-14 3Q-14 -12 0 -20Q14 -11 14 3', null, brass, 3);
      glow(c, 0, 7, 24, '#ffb42c', 0.48);
      c.restore();
    }
    path(c, 'M154 839Q400 926 646 839L555 911L245 911Z', '#0d2439');
    path(c, 'M155 836Q400 921 645 836', null, brass, 7);
    for (let i = -6; i <= 6; i++) stud(c, ox + 32 * i, 896 - i * i * 0.7, 5.2, i % 2 === 1);
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(ox, 0);
      c.scale(sign, 1);
      tube(c, 'M141 892Q106 932 49 952M173 886Q173 908 146 924', 9);
      c.restore();
    }
  });
  foundry(c, base, 101, 742, 596, 194, 274, 5);
  tube(c, 'M111 762Q400 824 692 762', 27);
  tube(c, 'M130 791Q400 848 670 791', 11, false);
  tube(c, 'M137 742Q400 793 663 742', 11);
  for (let i = -8; i <= 8; i++) {
    const x = ox + i * 31,
      y = 791 - 0.357 * i * i;
    stud(c, x, y, 6.7, i % 4 === 0);
  }
  // Faceted pendant encloses an opalescent light.
  const prism = 'M344 964L399 1073L456 964L429 928H368Z';
  path(c, prism, grad(c, 344, 930, 448, 1015, '#fffebe', '#81faf3', '#259fc6', '#2870aa', '#b4ffff'), dark, 6);
  path(c, 'M347 966L384 973L399 1065L415 974L450 966L398 951Z', '#ebffff90');
  path(c, 'M366 939L382 976L399 1069M436 939L416 977L399 1069M346 965L399 979L451 965', null, '#edffffba', 3.4);
  path(c, 'M330 923Q400 944 470 923L449 962L398 950L350 962Z', cast(c, 924, 965), ink, 5.3);
  path(c, 'M351 944Q400 954 446 944', null, '#b6fbe8', 3);
  glow(c, 397, 995, 68, '#64fbf5', 0.61);
  glint(c, 389, 985, 28);
  // Brass medallion and north star, visible even at the 190px play size.
  stud(c, 400, 817, 61);
  dot(c, 400, 817, 51, grad(c, 377, 765, 410, 875, '#1c344b', '#217c80', '#17364e', '#182940'), ink, 5);
  dot(c, 400, 817, 43, null, '#c1894a', 2);
  sparkle(c, 400, 817, 56, '#ce7832', 8, 0.37);
  sparkle(c, 400, 817, 51, cream, 8, 0.28);
  stud(c, 400, 817, 13, true);
}

function barnacle(c, x, y, r, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(r / 12, r / 12);
  path(
    c,
    'M-16 13L-10 -8H11L17 14Q0 22 -16 13',
    grad(c, -13, -2, 15, -5, '#5d3c4a', '#e9ba88', '#ffe9b6', '#8c5657', '#713f51'),
    ink,
    3,
  );
  oval(c, 0, -8, 11, 7, '#3f2842', '#ffe8b5', 3);
  path(c, 'M-7 0L-10 10M5 -1L8 9', null, '#fee4a3', 2);
  c.restore();
}

function coral(c, x, y, height, sign = 1) {
  c.save();
  c.translate(x, y);
  c.scale((height / 100) * sign, height / 100);
  for (const [d, r] of [
    ['M0 0Q-26 -34 -19 -94', 9],
    ['M-13 -23Q-42 -24 -54 -53', 8],
    ['M-34 -32Q-50 -54 -36 -65', 5],
    ['M-19 -58Q-45 -63 -42 -84', 6],
    ['M-20 -66Q-4 -70 4 -90', 5],
    ['M-15 -36Q7 -42 10 -71', 8],
    ['M7 -57Q23 -63 23 -73', 5],
    ['M-18 -81Q-26 -91 -23 -105', 4],
  ]) {
    path(c, d, null, '#621e41', r + 3);
    path(c, d, null, grad(c, 0, -92, -5, 0, '#ffb583', '#ed5b64', '#9f234d'), r);
    path(c, d, null, '#ffcf9c9b', r * 0.26);
  }
  c.restore();
}

function reef(c) {
  const rng = random(1893);
  for (const [x, y, s] of [
    [118, 595, -1],
    [177, 762, -1],
    [651, 770, 1],
    [675, 591, 1],
    [246, 892, -1],
    [557, 902, 1],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, 1);
    const size = 0.66 + rng() * 0.49;
    c.scale(size, size);
    for (let i = 0; i < 8; i++) {
      const xx = (rng() - 0.5) * 93,
        yy = 7 - rng() * 18;
      const r = 9 + rng() * 16;
      oval(
        c,
        xx,
        yy,
        r,
        r * 0.75,
        grad(c, xx - r, yy - r, xx + r, yy + r, '#4fc0ac', '#157674', '#123348', '#102135'),
        ink,
        3,
      );
    }
    for (let i = 0; i < 7; i++) {
      const xx = rng() * 66 - 30,
        yy = -3 - rng() * 15;
      const r = 4 + rng() * 6;
      barnacle(c, xx, yy, r, (rng() - 0.5) * 1.25);
    }
    c.restore();
  }
}

function orrery(c) {
  const scale = cast(c, 364, 731);
  dot(c, ox, oy, 186, null, '#1e1932', 16);
  dot(c, ox, oy, 186, null, scale, 11);
  dot(c, ox, oy, 170, null, '#d58437', 3);
  dot(c, ox, oy, 157, null, '#ffcb6852', 2);
  for (let i = 0; i < 60; i++) {
    c.save();
    c.translate(ox, oy);
    c.rotate((i * TAU) / 60);
    path(c, i % 5 ? 'M0 -171V-164' : 'M0 -175V-153', null, i % 5 ? '#ffbf54' : '#fff69c', i % 5 ? 2 : 5);
    if (i % 10 === 0) {
      stud(c, 0, -186, 11);
      dot(c, 0, -186, 7, cream);
      glint(c, 0, -186, 21);
    }
    c.restore();
  }
}

function orbit(c) {
  oval(c, ox, oy, 196, 86, null, '#672738', 12);
  oval(
    c,
    ox,
    oy,
    196,
    86,
    null,
    grad(c, 207, 525, 562, 608, '#ffdd8e', '#fffacd', '#fb992a', '#af592d', '#fff8a0'),
    8,
  );
  oval(c, ox, oy, 192, 79, null, '#fff480b7', 2);
  for (const side of [-1, 1]) {
    stud(c, ox + side * 196, oy, 14);
    dot(c, ox + side * 196, oy, 9, lemon);
    glow(c, ox + side * 196, oy, 20, '#ffc038', 0.61);
  }
}

const lemon = '#fff5a5';

function lantern(c) {
  glow(c, ox, oy, 213, '#fa6116', 0.89);
  glow(c, ox, oy, 176, '#ffa81b', 0.84);
  for (let i = 0; i < 24; i++) {
    c.save();
    c.translate(ox, oy);
    c.rotate((i * TAU) / 24);
    const length = i % 3 === 0 ? 136 : 113;
    path(
      c,
      'M-15 -67L0 -' + length + 'L15 -67Z',
      grad(c, 0, -length, 0, -66, '#fff692', '#f77a26', '#ffe367'),
      '#c55822',
      2.5,
    );
    path(c, 'M-9 -78L0 -' + (length - 2) + 'L0 -79Z', '#fff5bdaf');
    if (i % 3 === 0) glint(c, 0, -length, 16, lemon);
    c.restore();
  }
  dot(c, ox, oy, 90, cast(c, 458, 645), shade, 4);
  dot(c, ox, oy, 81, '#ffbd39', '#ffe896', 4);
  dot(c, ox, oy, 76, halo(c, 397, 539, 92, '#ffffff', '#fffde8', '#ffffa8', '#ffca21', '#f85b0f'));
  sparkle(c, ox, oy, 90, '#fffdb9', 12, 0.5);
  sparkle(c, ox, oy, 74, '#fffef1', 8, 0.46);
  dot(c, ox, oy, 30, '#fffff8');
  glow(c, ox, oy, 122, '#fff785', 0.55);
}

function reflex(c) {
  path(c, 'M200 561Q184 436 322 357Q218 438 239 561Q220 506 231 486Z', '#9afaff29');
  path(c, 'M226 479Q242 415 318 376M516 376Q568 410 578 447M585 455L593 474', null, '#c7ffff94', 6.5);
  path(c, 'M258 421Q272 404 283 398M574 652Q592 630 597 606', null, '#fffdddb3', 3.8);
  oval(c, 286, 402, 16, 6, '#efffff', null, 0, -0.55);
  dot(c, 311, 386, 5, '#e1ffff');
  glint(c, 274, 410, 15);
}

function pennant(c) {
  const silk = 'M-20 -11Q-39 49 -20 98Q-5 132 -30 172L-3 149L7 188Q38 143 21 93Q0 41 22 -10Z';
  path(c, silk, grad(c, 0, -12, 0, 185, '#8e2346', '#ea5040', '#7e234c', '#cc4746', '#ea5b47'), '#351634', 5);
  path(c, 'M-14 -11Q-32 44 -15 91Q-2 129 -13 149M11 -5Q-4 38 14 89Q31 134 14 160', null, '#f9b851', 4);
  sparkle(c, -5, 55, 17, cream, 8, 0.35);
  path(c, 'M-6 28Q-11 45 12 116M-29 12L19 12', null, brass, 2.7);
}

export function buildBeacon(plate) {
  plate(
    'tower',
    -16,
    -48,
    832,
    871,
    (c) => {
      casing(c);
      coral(c, 105, 597, 59);
      coral(c, 699, 590, 68, -1);
      coral(c, 144, 768, 86);
      coral(c, 674, 767, 122, -1);
      coral(c, 664, 757, 71);
    },
    1.2,
  );
  plate(
    'foundation',
    68,
    708,
    664,
    389,
    (c) => {
      lower(c);
      coral(c, 237, 886, 79);
      coral(c, 561, 901, 61, -1);
    },
    1.2,
  );
  plate('reef', 24, 510, 752, 446, reef);
  plate('clock', 181, 332, 438, 436, orrery, 1.25);
  plate('orbit', 180, 448, 440, 204, orbit, 1.25);
  plate('lantern', 181, 331, 438, 438, lantern, 1.35, 0.2);
  plate('glass', 166, 336, 466, 370, reflex, 1, 0.1);
  plate('pennant', -50, -20, 100, 220, pennant);
  plate(
    'lit',
    -112,
    -112,
    224,
    224,
    (c) => {
      glow(c, 0, 0, 110, '#ff8b16', 0.62);
      glow(c, 0, 0, 60, '#ffb826', 0.84);
      glow(c, 0, 0, 30, '#ffffb3', 0.95);
      glint(c, 0, 0, 38);
    },
    1,
    0,
  );
}

export function drawBeacon(draw, x, y, width, t, progress = 0) {
  const part = rig(draw, x, y, width / 800, ox, oy);
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.7);
  const a = 0.55 + 0.22 * progress;
  part('tower');
  part('pennant', 0, 0, 0.12 + 0.14 * Math.sin(t * 1.95), 1, 1, 1, 76, 660);
  part('pennant', 0, 0, -0.14 + 0.14 * Math.cos(t * 2), -1, 0.88, 1, 722, 658);
  part('foundation');
  part('reef');
  part('clock', ox, oy, 0.089 * t);
  part('orbit', ox, oy, -0.69 + 0.18 * Math.sin(t * 0.55), 1, 0.86 + 0.13 * Math.sin(t * 0.91));
  part('orbit', ox, oy, 0.78 + 0.23 * Math.cos(t * 0.52), 0.99, 0.86 + 0.17 * Math.cos(t * 0.84));
  const size = 0.94 + 0.055 * pulse + 0.12 * progress;
  part('lantern', ox, oy, -0.12 * t, size, size);
  part('lit', 0, 0, 0, 1.9, 1.9, 0.26 + 0.44 * progress + 0.1 * pulse, ox, oy);
  part('glass');
  for (const side of [-1, 1]) {
    const k = a + 0.04 * Math.sin(t * 4.23 + side);
    part('lit', 0, 0, 0, k, k, k, ox + side * 332, 473);
  }
  part('lit', 0, 0, 0, 0.52, 0.52, a, 400, 99);
}
