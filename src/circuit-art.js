import { spruce, roadMaterial, grandstand } from './surfaces.js';
import * as T from 'three';
import { Batch, texture, label, random, PI } from './shapes.js';
import { samples, finish, trackId, nearest, barrierDistance } from './course.js';
const at = (p, x, h = 0, z = 0) => [
  p.x + p.nx * x - p.nz * z,
  p.y + h - z * p.slope,
  p.z + p.nz * x + p.nx * z,
];
const near = (i) => samples[(samples.length + i) % samples.length];
function stand(b, p, side, crowd) {
  const block = (x, y, z, w, h, d, c) => b.box(...at(p, x * side, y, z), w, h, d, c, p.heading);
  const steel = 0x343b46;
  block(17, 1.1, 0, 11, 2.4, 11.98, steel);
  for (let k = 0; k < 7; k++) {
    const y = 2.3 + k * 0.68;
    block(12 + k * 1.35, y, 0, 1.37, 0.7, 12, 0x93949a);
    const x = side * (11.79 + k * 1.35);
    const tint = k % 2 ? 0xbdcada : 0xd9e1eb;
    crowd.quad(
      at(p, x, y + 0.31, -6),
      at(p, x, y + 0.31, 6),
      at(p, x, y + 2.03, 6),
      at(p, x, y + 2.03, -6),
      tint,
      k % 2,
      0,
      1 - (k % 2),
      1,
    );
    block(11.9 + k * 1.35, y + 0.56, 0, 0.32, 0.38, 11.98, k % 2 ? 0x74272a : 0x374561);
  }
  for (const x of [12, 22]) block(x, 5, 5.8, 0.17, 10, 0.17, steel);
  block(16, 10.03, 0, 14, 0.32, 12.08, 0xebeee7);
  for (let j = 0; j < 4; j++) block(10 + j * 3, 9.78, 0, 0.24, 0.31, 12, steel);
  block(9.1, 9.81, 0, 0.23, 0.69, 12, 0xe0412c);
}
function pit(b, p, n) {
  const block = (x, y, z, w, h, d, c) => b.box(...at(p, x, y, z), w, h, d, c, p.heading);
  block(21, 3.8, 0, 13, 8, 11.95, 0xb0b3b0);
  block(14.4, 1.82, 0, 0.4, 3.7, 10.92, 0x232937);
  block(14.1, 4, 0, 0.52, 0.57, 11.95, n % 3 ? 0x263244 : 0xd43a1b);
  block(14.25, 5.78, 0, 0.65, 2.5, 11.92, 0x33536a);
  for (let i = 0; i < 6; i++) block(13.87, 5.78, i * 2 - 5, 0.14, 2.41, 0.11, 0xaecad1);
  for (let j = 0; j < 3; j++) block(13.3, 1.8, j * 3.84 - 3.84, 0.85, 3.62, 0.31, 0xcacbc5);
  block(18.9, 7.44, 0, 14, 0.4, 11.99, 0xe6e1d7);
  block(13.9, 7.75, 0, 0.36, 0.33, 12, 0x303443);
  block(13.3, 3.67, 0, 2.4, 0.15, 11.93, 0xe8e5cf);
  block(17, 9, 0, 2, 2, 9, 0x65727a);
  for (let j = 0; j < 12; j++) block(13.71, 8.32, j - 5.5, 0.07, 1.37, 0.07, 0x283440);
  block(13.71, 9, 0, 0.1, 0.088, 12, 0x31343c);
  for (let j = 0; j < 4; j++) block(13.62, 5.08 + j * 0.44, 0, 0.07, 0.033, 12, 0x708586);
}
function gantry(group, b, p, title) {
  const frame = (x, y, z, w, h, d, c) => b.box(...at(p, x, y, z), w, h, d, c, p.heading);
  for (const x of [-8.85, 8.85]) {
    for (const z of [-0.65, 0.65]) frame(x, 3.5, z, 0.34, 7, 0.35, 0x252a32);
    frame(x, 6.84, 0, 0.49, 1.35, 1.64, 0x363948);
  }
  frame(0, 6.81, 0, 18.3, 1.88, 1.35, 0x141d2a);
  frame(0, 5.91, 0.73, 18.4, 0.083, 0.05, 0xf7a325);
  const sign = new Batch();
  sign.quad(
    at(p, -9, 5.99, 0.69),
    at(p, 9, 5.99, 0.69),
    at(p, 9, 7.69, 0.69),
    at(p, -9, 7.69, 0.69),
    0xffffff,
  );
  sign.mesh(group, label(title, '#ffffff', '#151e2f', 1536, 150), true);
}
function forest(b, rng, p, side) {
  const d = side * (15 + 39 * rng());
  const [x, y, z] = at(p, d);
  if (nearest(x, z, false).distance < 13) return;
  const size = 13 + rng() * 22;
  const tint = [0xa7bab1, 0xc0c8b7, 0xd3cda9, 0x879e9b, 0xf4f5c2][Math.floor(rng() * 5)];
  const start = rng() * PI;
  for (let k = 0; k < 2; k++) {
    const a = start + (k * PI) / 2;
    const dx = Math.sin(a) * size * 0.24,
      dz = Math.cos(a) * size * 0.24;
    b.quad(
      [x - dx, y - 6, z - dz],
      [x + dx, y - 6, z + dz],
      [x + dx, y + size - 6, z + dz],
      [x - dx, y + size - 6, z - dz],
      tint,
    );
  }
}
export function circuit() {
  const group = new T.Group(),
    rng = random();
  const spa = trackId === 'spa';
  const asphalt = roadMaterial(),
    treeMap = spruce(),
    people = grandstand();
  const ad = label('APEX     •     NEXT', '#fff', '#202730');
  const count = samples.length;
  const onGrid = (i) => (spa ? i < 92 || i > count - 55 : i < 45);
  const start = new Batch();
  for (let n = 0; n < count; n += 96) {
    const b = new Batch(),
      paving = new Batch(),
      ads = new Batch(),
      detail = new Batch(),
      trees = new Batch(),
      crowd = new Batch();
    for (let i = n; i < Math.min(n + 96, count); i++) {
      const p = near(i),
        q = near(i + 1);
      function strip(a, c, h, color, endA = a, endC = c, hh = h) {
        b.quad(at(p, a, h), at(p, c, h), at(q, endC, hh), at(q, endA, hh), color);
      }
      paving.quad(
        at(p, -5.88),
        at(p, 5.88),
        at(q, 5.88),
        at(q, -5.88),
        0xffffff,
        0,
        i * 0.5,
        3,
        (i + 1) * 0.5,
      );
      for (const side of [-1, 1]) {
        const wall = barrierDistance(p, side) * side,
          next = barrierDistance(q, side) * side;
        strip(5.58 * side, 5.74 * side, 0.024, 0xfcf9ee);
        strip(5.76 * side, 6.54 * side, 0.012, Math.floor(i / 2) % 2 ? 0xd3261f : 0xf9eed7);
        strip(
          6.54 * side,
          wall,
          0.005,
          onGrid(i) || Math.abs(wall) > 11 ? 0x666669 : 0x497e62,
          6.54 * side,
          next,
        );
        b.quad(
          at(p, wall, -0.14),
          at(q, next, -0.14),
          at(q, next, 1.03),
          at(p, wall, 1.03),
          onGrid(i) ? 0xbebebb : i % 16 < 8 ? 0xcd3426 : 0xf3b932,
        );
        b.quad(
          at(p, wall, 1.03),
          at(q, next, 1.03),
          at(q, next + side * 0.5, 1.03),
          at(p, wall + side * 0.5, 1.03),
          0xe6dfcd,
        );
        if (i % 2 === 0) {
          const f = near(i + 2),
            w = barrierDistance(f, side) * side;
          b.box(...at(p, wall + side * 0.28, 1.91), 0.082, 2.25, 0.085, 0x444854, p.heading);
          for (const h of [1.32, 2.92])
            b.quad(
              at(p, wall + side * 0.28, h),
              at(f, w + side * 0.28, h),
              at(f, w + side * 0.28, h + 0.043),
              at(p, wall + side * 0.28, h + 0.043),
              0x414951,
            );
        }
        if (i + 6 <= count && i % 6 === 0 && (onGrid(i) || i % 72 < 18)) {
          const f = near(i + 6),
            w = barrierDistance(f, side) * side - side * 0.21;
          ads.quad(
            at(p, wall - side * 0.21, 0.07),
            at(f, w, 0.07),
            at(f, w, 1.01),
            at(p, wall - side * 0.21, 1.01),
            0xffffff,
            side > 0 ? 1 : 0,
            0,
            side > 0 ? 0 : 1,
            1,
          );
        }
        strip(wall, side * 76, -0.19, i % 10 < 5 ? 0x617c40 : 0x668044, next, side * 76, -8);
        if (!onGrid(i)) forest(trees, rng, p, side);
      }
      if (onGrid(i) && i % 6 === 0) {
        stand(detail, p, -1, crowd);
        pit(detail, p, i / 6);
        if (i % 18 === 0) {
          const x = -10.88;
          detail.box(...at(p, x, 7), 0.088, 13.8, 0.086, 0xadb7be, p.heading);
          for (let k = 0; k < 3; k++)
            detail.box(
              ...at(p, x, 12.87, k * 0.73 + 0.47),
              0.053,
              1.42,
              0.735,
              [0x15151c, 0xffd534, 0xe6381b][k],
              p.heading,
            );
        }
      }
      if (i % 20 === 0 && onGrid(i)) {
        for (const side of [-1, 1]) {
          const x = side * 9.18;
          detail.box(...at(p, x, 5.32), 0.127, 9, 0.127, 0x656571, p.heading);
          detail.box(...at(p, x - side * 0.77, 9.81), 1.75, 0.081, 0.11, 0x48515d, p.heading);
          detail.box(...at(p, x - side * 1.56, 9.78), 0.54, 0.12, 1, 0xfff6d5, p.heading);
        }
      }
      if (i === finish.index + 12)
        gantry(group, b, p, spa ? '///    SPA   •   FRANCORCHAMPS    ///' : '///    BLACKRIDGE    ///');
      else if (i % 510 === 410) gantry(group, b, p, 'APEX     /     CIRCUIT      +      NEXT');
    }
    const road = paving.mesh(group);
    road.material.dispose();
    road.material = asphalt;
    if (crowd.xyz.length) {
      const fans = crowd.mesh(group, people);
      fans.material.alphaTest = 0.39;
    }
    if (trees.xyz.length) {
      const mesh = trees.mesh(group, treeMap);
      mesh.material.alphaTest = 0.44;
      mesh.material.alphaToCoverage = true;
      mesh.castShadow = true;
    }
    b.mesh(group).castShadow = true;
    if (ads.xyz.length) ads.mesh(group, ad);
    if (detail.xyz.length) detail.mesh(group).castShadow = true;
  }
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 3; j++) {
      const a = i * 0.35 - 5.6,
        h = j * 0.35;
      start.quad(
        at(finish, a, 0.026, h),
        at(finish, a + 0.35, 0.026, h),
        at(finish, a + 0.35, 0.026, h - 0.35),
        at(finish, a, 0.026, h - 0.35),
        (i + j) % 2 ? 0xecefe8 : 0x14151a,
      );
    }
  for (let i = 0; i < 20; i++) {
    const p = near(finish.index - 4 - i * 2),
      x = i % 2 ? 2.1 : -2.1;
    for (const s of [-1, 1]) {
      const a = x + s * 1.47;
      start.quad(
        at(p, a, 0.03, -2.8),
        at(p, a + 0.105, 0.03, -2.8),
        at(p, a + 0.105, 0.03, -1),
        at(p, a, 0.03, -1),
        0xf1eddd,
      );
    }
    start.quad(
      at(p, x - 1.47, 0.03, -2.8),
      at(p, x + 1.575, 0.03, -2.8),
      at(p, x + 1.575, 0.03, -2.66),
      at(p, x - 1.47, 0.03, -2.66),
      0xfff9df,
    );
  }
  start.mesh(group);
  distanceBoards(group);
  return group;
}

export function mountains() {
  const b = new Batch(),
    rng = random(158);
  for (let layer = 0; layer < 3; layer++) {
    const radius = 350 + layer * 134,
      N = 98;
    const top = Array.from(
      { length: N },
      (_, i) => 38 + Math.sin(i * 0.36 + layer) * 18 + Math.cos(i * 0.73) * 8 + rng() * 14 + layer * 36,
    );
    const v = (i, h) => [Math.cos((i * 2 * PI) / N) * radius, h, Math.sin((i * 2 * PI) / N) * radius];
    for (let i = 0; i < N; i++) {
      const a = top[i],
        c = top[(i + 1) % N];
      b.quad(v(i, -180), v(i, a), v(i + 1, c), v(i + 1, -180), [0x254437, 0x365364, 0x476487][layer]);
      if (!layer)
        for (let k = 0; k < 24; k++) {
          const [x, y, z] = v(i + k / 24, a + ((c - a) * k) / 24);
          b.cone(x, y - 4, z, 1.48, 5 + rng() * 7, 0x264938, 4);
        }
    }
  }
  const group = new T.Group();
  b.mesh(group);
  return group;
}
function distanceBoards(group) {
  const panels = [50, 100, 150].map(() => new Batch());
  let last = -100;
  for (const p of samples) {
    const turn = near(p.index + 11).heading - p.heading;
    const bend = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(bend) < 0.31 || p.index - last < 94) continue;
    last = p.index;
    const side = -Math.sign(bend);
    for (const [j, board] of panels.entries()) {
      if (trackId !== 'spa' && j > 0) continue;
      const a = near(p.index - 25 * (j + 1)),
        x = side * (barrierDistance(a, side) - 0.73);
      board.quad(
        at(a, x - 0.81, 1.48),
        at(a, x + 0.81, 1.48),
        at(a, x + 0.81, 2.52),
        at(a, x - 0.81, 2.52),
        0xffffff,
      );
    }
  }
  for (const [j, b] of panels.entries())
    if (b.xyz.length) b.mesh(group, label(String((j + 1) * 50), '#161c2a', '#fafbf7', 256, 164));
}
