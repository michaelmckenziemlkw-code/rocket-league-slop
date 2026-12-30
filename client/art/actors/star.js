import { path, oval, dot, grad, halo, clip, glow, glint, rig, random } from './paint.js';

function body(c) {
  // Soft corners, like an animal trying to remember a star's shape.
  const shape =
    'M173 69Q198 -15 235 59Q255 107 271 117Q296 135 360 134Q447 139 382 196Q317 244 322 268Q337 329 325 360Q314 399 254 357Q218 324 192 329Q173 329 118 360Q54 399 72 319Q94 267 77 236Q60 217 26 188Q-19 143 60 136Q132 132 147 115Q164 99 173 69Z';
  path(c, shape, halo(c, 201, 188, 184, '#ffffed', '#fffeb8', '#ffed59', '#ffb537', '#f96921'), '#d76024', 7);
  clip(c, shape, () => {
    path(c, 'M77 354Q94 271 82 242Q102 257 104 284Q96 357 173 324Q122 361 77 354Z', '#fff1348a');
    path(c, 'M245 321Q312 357 307 281Q318 359 283 349Z', '#fff76d99');
    for (let j = 0; j < 5; j++) {
      c.save();
      c.translate(201, 210);
      c.rotate(j * Math.PI * 0.4);
      path(
        c,
        'M-42 -113Q7 -76 3 -172Q32 -117 5 -72L-23 -54Z',
        grad(c, 0, -160, 0, -34, '#fffac5b9', '#fff6863f'),
      );
      path(c, 'M-16 -87Q-18 -120 -2 -147L-9 -115Z', '#ffffe6be');
      path(c, 'M11 -150Q23 -124 22 -99M27 -88L49 -66', null, '#d760214a', 5);
      const rng = random(j + 50);
      for (let i = 0; i < 30; i++) {
        const x = (rng() - 0.5) * 114,
          y = -93 - rng() * 76;
        dot(c, x, y, 1 + rng() * 4.1, i % 2 ? '#ffc03b80' : '#fffed269');
      }
      for (const [x, y, s] of [
        [-21, -114, 7],
        [-14, -134, 4.2],
        [-29, -95, 2.7],
      ]) {
        dot(c, x, y, s, '#fffba8');
        dot(c, x - 1, y - 1, s * 0.6, '#fffff4');
      }
      c.restore();
    }
    path(
      c,
      'M86 236Q113 172 183 167Q210 148 248 163Q293 162 310 234Q263 298 202 301Q128 296 86 236',
      halo(c, 204, 222, 113, '#fffffd', '#ffffec', '#fff97900'),
    );
    glow(c, 204, 246, 94, '#ffffe5', 0.85);
    glow(c, 118, 236, 51, '#fe7c2d', 0.88);
    glow(c, 294, 237, 51, '#fe7c2d', 0.88);
    path(c, 'M105 241L115 233M120 243L130 235M280 242L288 234M297 242L306 234', null, '#ff7827', 5);
    path(c, 'M188 229Q203 249 221 227Q204 263 188 229Z', '#d06517', '#ab521b', 5);
    path(c, 'M193 231Q205 239 217 228', null, '#ffbc3d', 2);
    path(c, 'M30 178Q18 153 72 151Q12 165 61 197Z', '#ffffe8e0');
    path(c, 'M318 156Q388 131 385 171Q379 145 318 156Z', '#fffbb0');
    path(c, 'M181 76Q196 28 213 49M97 146Q124 143 143 133M277 130Q311 144 357 139', null, '#ffffea', 6.5);
  });
  path(c, shape, null, '#fff77e', 5);
  path(
    c,
    'M34 195Q-19 143 60 136Q132 132 147 115Q164 99 173 69Q198 -15 235 59Q255 107 271 117Q296 135 360 134',
    null,
    '#fffff2',
    6.5,
  );
  path(c, 'M195 144L202 108L210 144L241 152L211 161L203 181L195 161L161 152Z', '#fffff9');
  glint(c, 108, 139, 18);
  glint(c, 317, 280, 14);
}

function eyes(c) {
  for (const x of [145, 262]) {
    oval(c, x, 207, 16, 23, grad(c, x, 190, x, 232, '#29162b', '#541925', '#b35b20'), '#953012', 3);
    dot(c, x + 3, 199, 7.6, '#fffffa');
    dot(c, x - 5, 216, 3.8, '#ffd35c');
  }
}

function silk(c) {
  const shape = 'M2 -32C27 71 -94 89 -68 200Q-66 132 11 109Q76 73 38 -34Z';
  path(c, shape, grad(c, 45, 37, -67, 198, '#fffab5d9', '#ffd23999', '#ff8b18a8', '#ffc6462b'), '#ffc038b7', 4);
  path(c, 'M9 29Q20 58 -12 87Q-64 127 -60 167Q-44 115 3 98Q55 81 49 23Q29 88 -8 91Z', '#fff992a8');
  path(c, 'M-72 178C-79 84 17 75 4 21M-55 152Q-39 121 -6 109', null, '#fff8adbe', 3);
  path(c, 'M38 40C23 123 -116 45 -101 195', null, '#ffcc53c2', 4);
  for (const [x, y, r] of [
    [-74, 135, 5],
    [-95, 191, 4],
    [-87, 143, 3.8],
    [-46, 103, 7],
    [-56, 192, 3],
  ]) {
    glow(c, x, y, r * 3.4, '#ffc549', 0.74);
    dot(c, x, y, r * 0.72, '#fff686');
  }
}

export function buildStar(plate) {
  plate('silk', -120, -40, 190, 256, silk);
  plate('stella', -10, -5, 436, 401, body);
  plate('sparkEyes', 120, 171, 179, 69, eyes, 1, 0.2);
  plate(
    'sparkNap',
    120,
    171,
    179,
    69,
    (c) => {
      path(c, 'M128 209Q144 192 163 209M245 209Q262 192 279 209', null, '#722119', 9);
    },
    1,
    0.2,
  );
  plate(
    'shine',
    -64,
    -64,
    128,
    128,
    (c) => {
      glow(c, 0, 0, 62, '#fff785', 0.75);
      glow(c, 0, 0, 31, '#fff689');
      glint(c, 0, 0, 38);
    },
    1,
    0,
  );
}

export function drawStar(draw, x, y, width, t) {
  const part = rig(draw, x, y, width / 400, 201, 203, 1, 0.1 * Math.sin(t * 2.71));
  const beat = Math.sin(t * 4.65);
  const sx = 1 + beat * 0.033;
  const sy = 1 - beat * 0.031;
  const phase = Math.sin(t * 3);
  const blink = Math.min(1, Math.max(0, Math.abs((t % 4.37) - 2.67) * 11 - 0.2));
  part('silk', 0, 0, 0.51 + phase * 0.27, 1, 1 + 0.11 * beat, 0.92, 175, 253);
  part('silk', 0, 0, -0.54 + Math.sin(t * 3.7) * 0.28, -1, 1 - 0.11 * beat, 0.92, 236, 253);
  part('silk', 0, 0, 0.28 + phase * 0.21, 0.53, 1.21 + 0.12 * phase, 0.7, 207, 265);
  part('stella', 201, 203, 0, sx, sy);
  if (blink > 0) part('sparkEyes', 201, 207, 0, sx, sy * (0.47 + 0.53 * blink), blink);
  if (blink < 1) part('sparkNap', 201, 207, 0, sx, sy, 1 - blink);
  const sparkle = 0.38 + 0.47 * Math.pow((phase + 1) * 0.5, 6);
  part('shine', 0, 0, 0, sparkle, sparkle, 0.9, 198, 208 - 166 * sy);
  part('shine', 0, 0, 0, 0.86 - sparkle * 0.5, 0.86 - sparkle * 0.5, 0.75, 201 + 170 * sx, 147);
}
