import { path, oval, dot, grad, halo, clip, glow, glint, rig, random } from './paint.js';

const deep = '#360e3b';
const lemon = '#fff9ae';

// Inside surfaces are cooler than the skin. Staggered tentacles go between the
// inner and outer bells so the changing silhouette stays connected as it pulses.
function underside(c) {
  path(
    c,
    'M19 226C19 360 425 386 448 237C427 159 56 135 19 226',
    grad(c, 177, 209, 195, 335, '#270936', '#7f1744', '#d03b77', '#90397977'),
    '#ff6b9fbb',
    5,
  );
  path(c, 'M46 246Q54 311 141 300Q145 344 223 318Q258 354 308 304Q417 322 433 249', null, '#ffb0ac', 3.5);
  oval(c, 234, 270, 178, 45, halo(c, 231, 262, 157, '#fff0b0', '#ff5143', '#5a1041c9', '#27114299'));
  oval(c, 236, 267, 121, 34, grad(c, 233, 239, 230, 301, '#5e1147', '#360d3b', '#ff4667'), '#ff7b82', 3);
  glow(c, 235, 271, 74, '#ff9e51', 0.92);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.203 + 0.36;
    const x = 231 + Math.cos(a) * 157,
      y = 266 + Math.sin(a) * 47;
    dot(c, x, y, 4, '#ffd1a6');
  }
}

function petal(c, d, x, saturation, fill) {
  path(c, d, fill, '#ff918b', 4);
  clip(c, d, () => {
    glow(c, x, 232, 59, '#ff2d34', saturation);
    path(
      c,
      'M55 229Q216 126 411 214L457 317L34 349Z',
      grad(c, x, 177, x, 291, '#ff6c7e00', '#f6234b59', '#750f4440'),
    );
    const rng = random(17 * x);
    for (let i = 0; i < 86; i++) {
      const px = x + (rng() - 0.5) * 127;
      const py = 115 + rng() * 157;
      const r = 1.3 + rng() * 4.5;
      oval(c, px, py, r * 0.8, r, i % 4 === 1 ? '#55083433' : '#ffc38242', i % 3 === 1 ? '#ffedde40' : null, 2);
    }
  });
}

function plume(c) {
  const silhouette =
    'M15 242C9 118 108 22 230 22C371 20 455 122 449 245Q445 297 394 272Q341 324 294 274Q232 337 165 274Q124 329 67 268Q9 296 15 242Z';
  path(c, silhouette, halo(c, 222, 56, 237, '#ffec9e', '#ff6753', '#ee174f', '#710b41'), deep, 8);
  clip(c, silhouette, () => {
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign < 0 ? 465 : 0, 0);
      c.scale(sign, 1);
      const side = 'M232 20C378 41 435 140 393 273Q466 303 443 188Q409 39 232 20Z';
      petal(
        c,
        side,
        418,
        0.8,
        grad(c, 365, 72, 462, 275, '#ffffdb', '#ef839b', '#f33558', '#7b1049', '#440d46'),
      );
      const oblique = 'M232 19C328 47 328 167 293 274Q353 330 395 266Q455 84 232 19Z';
      petal(c, oblique, 357, 0.52, grad(c, 285, 36, 383, 277, '#ffe36b', '#ff8b5c', '#ec2b58', '#721147'));
      path(c, 'M244 21C334 62 376 151 352 217Q360 91 244 21Z', '#ffce7999');
      path(c, 'M293 271C313 231 345 174 372 176Q392 180 401 234Q383 157 357 215Q324 286 293 271Z', '#7110405c');
      path(c, 'M300 268C346 211 336 185 373 193C353 200 347 259 300 268Z', '#ffb36796');
      path(c, 'M345 145Q341 82 291 56M342 109l7 17M431 230Q429 172 402 144', null, '#ffd47c88', 4);
      for (let i = 0; i < 5; i++) {
        const x = 319 + i * 14,
          y = 254 - Math.sin(i * 0.6) * 7 - i * 6;
        dot(c, x, y, 4 + Math.sin(i * 0.78) * 3, '#ff6383', '#ffb879', 2);
        dot(c, x, y - 1, 2.7 + Math.sin(i * 0.78), lemon);
      }
      path(c, 'M348 278Q388 259 399 189', null, '#ff8785a6', 3.2);
      c.restore();
    }
    const center = 'M232 19C149 51 129 181 165 274Q232 339 295 274C332 165 304 48 232 19Z';
    petal(
      c,
      center,
      232,
      0.74,
      grad(c, 188, 19, 232, 292, '#ffffb9', '#ff966e', '#ff425a', '#b61149', '#59113b'),
    );
    path(c, 'M232 48Q236 124 293 153Q263 145 232 115Q202 149 170 151Q226 110 232 48Z', '#ffdda051');
    path(c, 'M163 228C165 176 199 188 230 146Q245 171 289 188Q244 178 228 198Q212 182 163 228Z', '#720e417a');
    path(c, 'M175 260Q222 224 232 185Q232 220 290 261Q271 256 238 239L232 277L222 235Z', '#ff776652');
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign < 0 ? 464 : 0, 0);
      c.scale(sign, 1);
      path(c, 'M222 49Q180 98 184 153M201 60Q161 93 164 152M174 176Q200 154 228 157', null, '#ffeaafb3', 4.5);
      path(c, 'M185 263Q218 220 232 162Q220 241 185 263Z', '#ffb775');
      for (let i = 0; i < 5; i++) {
        const x = 190 + i * 8,
          y = 246 - i * i * 3;
        dot(c, x, y, 4.5 - i * 0.4, '#fff5a7');
      }
      for (let i = 0; i < 7; i++) {
        const x = 127 + Math.cos(i * 0.37) * 18;
        const y = 75 + i * 14;
        dot(c, x, y, 2 + i * 0.4, '#ffdaa7');
      }
      c.restore();
    }
    glow(c, 227, 119, 105, '#ffed8d', 0.56);
    // Cold surface reflected on the polished outer skin.
    path(c, 'M22 179Q91 -44 286 32Q102 22 22 179Z', '#a6ffff80');
    path(c, 'M48 166Q69 104 117 87Q68 130 48 166Z', '#fffad6');
    path(c, 'M408 136Q427 163 430 214M93 93Q136 57 175 54M209 38L236 36', null, '#ffffebb0', 6);
    oval(c, 124, 81, 26, 8, '#fffbe6', null, 0, -0.54);
    oval(c, 89, 107, 9.5, 6, '#ffffc9', null, 0, -0.64);
    dot(c, 163, 63, 5, '#fdffeb');
    for (let j = 0; j < 5; j++) {
      const x = [36, 115, 231, 354, 425][j],
        y = [254, 263, 266, 263, 254][j];
      const r = j === 2 ? 12 : j % 2 ? 8 : 5;
      dot(c, x, y, r, '#ff555d', '#a01443', 2);
      dot(c, x, y - 2, 0.75 * r, lemon);
      glow(c, x, y, r * 2.8, '#ff7047', 0.41);
    }
  });
  path(c, 'M15 242C9 118 108 22 230 22C371 20 455 122 449 245', null, '#f76c85', 6);
  path(c, 'M15 215C25 96 111 22 230 22Q386 19 437 162', null, '#b7ffff', 4.8);
  path(c, 'M45 134Q109 21 228 23Q328 22 395 92', null, '#fffce1', 3.8);
  path(
    c,
    'M15 242Q10 296 67 268Q124 329 165 274Q232 337 294 274Q341 324 394 272Q445 297 449 245',
    null,
    '#ff6470',
    6,
  );
  path(
    c,
    'M55 273Q73 263 92 277M144 284L165 274L186 287M275 289L294 274L314 287M375 283Q392 268 404 276',
    null,
    '#ffedb9',
    4,
  );
  glint(c, 103, 93, 17);
}

function stinger(c) {
  const ribbon = 'M-12 -26C55 123 -73 106 -24 198Q-13 225 -22 258Q8 225 -6 185C-34 124 86 122 12 -23Z';
  path(
    c,
    ribbon,
    grad(c, -28, 12, 16, 253, '#6d0f49', '#ff5d70', '#a01455', '#ea497a', '#ff76914f'),
    '#8f225dcb',
    3,
  );
  path(c, 'M-12 -8C35 97 -77 133 -19 196Q-46 127 4 100Q39 70 -12 -8', '#ff8d8a85');
  path(c, 'M13 -18C77 119 -45 104 -6 185M-27 192Q-14 208 -21 240', null, '#ffba9e', 3);
  path(c, 'M-1 104L24 106L28 89Q10 75 -1 104Z', '#b50e40');
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(i * 1.5 + 0.5) * 18,
      y = 53 + i * 50;
    dot(c, x, y, 5.2, '#ff5271');
    glow(c, x, y, 12, '#ffc86b', 0.72);
    dot(c, x, y, 2.6, '#fffebc');
  }
}

function filament(c) {
  const d = 'M4 -7C-10 69 36 83 21 136S-33 221 -4 291';
  path(c, d, null, grad(c, 0, 4, 0, 291, '#cc114c', '#ffa193', '#da3971', '#ff8e86bd'), 5);
  path(c, 'M16 71Q44 108 18 153', null, '#fff3b1bc', 2.7);
  path(c, 'M2 32C-48 103 11 151 -43 206Q-58 226 -52 253', null, '#ff598591', 3.2);
  for (const [x, y, r] of [
    [-17, 92, 4],
    [-44, 208, 3],
    [14, 71, 5],
    [19, 144, 6.5],
    [-5, 186, 4.2],
    [-16, 233, 6],
    [-4, 291, 5],
  ]) {
    dot(c, x, y, r, '#ff355e');
    dot(c, x + 0.24 * r, y - 0.3 * r, 0.61 * r, '#ffd297');
    glow(c, x, y, r * 2.8, '#ff576a', 0.68);
  }
  path(c, 'M-7 275Q-3 297 12 309', null, '#ffc0ac94', 2);
}

export function buildJelly(plate) {
  plate('skirt', 6, 148, 452, 212, underside);
  plate('hood', 2, 6, 462, 314, plume);
  plate('sting', -57, -34, 123, 302, stinger);
  plate('thread', -77, -13, 135, 335, filament);
  plate(
    'coralPulse',
    60,
    33,
    338,
    334,
    (c) => {
      glow(c, 232, 193, 148, '#ff4f2c', 0.62);
      glow(c, 232, 193, 91, '#ffbd47', 0.5);
      glow(c, 232, 193, 50, '#ffe895', 0.72);
      glint(c, 232, 193, 39, '#ffffa9');
    },
    1,
    0,
  );
}

export function drawJelly(draw, x, y, width, t) {
  const beat = t * 3.55;
  const squeeze = 0.5 + 0.5 * Math.sin(beat - 0.8 * Math.cos(beat));
  const sx = 1.04 - 0.14 * squeeze;
  const sy = 0.96 + 0.08 * squeeze;
  const part = rig(draw, x, y, width / 440, 232, 208, 1, 0.055 * Math.sin(t * 1.69));
  part('skirt', 232, 207, 0, sx, sy);
  for (let i = -3; i <= 3; i++) {
    const phase = beat - i * 0.63 + 0.4 * Math.sin(t * 0.75 + i * 0.8);
    const length = 1 - Math.abs(i * 0.112) + Math.cos(phase) * 0.083;
    const sway = 0.133 * Math.sin(phase - 1.4) - i * 0.034 * (1 - 2 * squeeze);
    const anchor = 232 + i * 46 * sx;
    const sign = i % 2 ? 1 : -1;
    part('thread', 0, 0, sway, sign, length, 0.83, anchor, 250 + 13 * squeeze);
    if (i % 2)
      part(
        'sting',
        0,
        0,
        0.041 * i + sway * 0.8,
        -Math.sign(i) * (0.93 + 0.14 * Math.cos(phase)),
        length,
        0.92,
        anchor + 5,
        259 + 10 * squeeze,
      );
  }
  part('hood', 232, 207, 0, sx, sy);
  part('coralPulse', 232, 207, 0, sx, sy, 0.24 + squeeze * 0.58);
}
