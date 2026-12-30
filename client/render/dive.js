import { TAU, clamp, unit, random, dist2, near, mix, crossesRock } from '../../shared/math.js';
import { DOCK_RADIUS, rangeOf, capacityOf, chargeOf } from '../../shared/motion.js';
import { drawSub, drawStar, drawAngler, drawJelly, drawBeacon, paints } from '../art/actors/index.js';
import { ocean, backdrop, dustCloud, haze, lamp, foam, sparkle } from './sea.js';
import { RELICS } from '../../shared/design.js';
import { treasure, guardian, relayGlow, relics, threads } from './encounters.js';
import { escort } from './family.js';
import { paintWakes } from './wake.js';
import { showWhale } from '../art/whale.js';

const { sin, cos, hypot } = Math;
// These events choose their own cues here or in the HUD.
const special = new Set([
  'sign',
  'pin',
  'relic',
  'mirrorIn',
  'calfWake',
  'calfHome',
  'calfCall',
  'calfWait',
  'pass',
  'lock',
  'omen',
  'rush',
  'pearl',
  'counter',
]);
const r0 = random(211179);
const dust = Array.from({ length: 110 }, () => [r0(), r0(), r0(), r0(), r0()]);
const amber = 0xffc362,
  cyan = 0x5df6ea,
  alarm = 0xff6047,
  white = 0xfbffff;
export const tint = (i) => Number('0x' + paints[i].slice(1));
const mod = (x) => x - Math.floor(x);
const inView = (cam, p, space = 100) =>
  p.x + space >= cam.x && p.x - space <= cam.right && p.y + space >= cam.y && p.y - space <= cam.bottom;
function getView(renderer, s, prefs, t, dt, previous, shake) {
  const { w, h } = renderer,
    hero = s.me,
    landscape = w >= h,
    up = s.map.zone === 5;
  const look = prefs.still ? 0 : 1;
  const maxScreen = landscape ? Math.min(h / 811, w / 990) : Math.min(w / 648, h / 913);
  const base = Math.max(w / 2310, h / 1550, maxScreen) * prefs.zoom;
  const zoom = base * (1 - (prefs.still ? 0 : 0.026 * Math.min(1, hypot(hero.vx, hero.vy) / 400)));
  const same = previous && previous.w === w && previous.h === h;
  const z = same ? mix(previous.z, zoom, 1 - Math.exp(-dt * 3)) : zoom;
  const halfW = w / (z * 2),
    halfH = h / (z * 2);
  const aimX = hero.x + clamp(hero.vx * 0.305, -134, 134) * look;
  const aimY = hero.y + (up ? -halfH * 0.22 : 0) + clamp(hero.vy * 0.31, -125, 125) * look;
  const beyondY = landscape ? 108 : Math.min(halfH * 0.44, 300);
  const targetX = clamp(
    aimX,
    halfW - Math.min(155, halfW * 0.23),
    s.map.width - halfW + Math.min(155, halfW * 0.23),
  );
  const targetY = clamp(aimY, halfH - beyondY, s.map.height - halfH + beyondY);
  let cx = targetX,
    cy = targetY;
  if (same && Math.abs(previous.cx - aimX) < halfW * 1.35 && Math.abs(previous.cy - aimY) < halfH * 1.35) {
    const k = 1 - Math.exp(-dt * (prefs.still ? 12 : 7.6));
    cx = mix(previous.cx, targetX, k);
    cy = mix(previous.cy, targetY, k);
  }
  if (s.map.width < halfW * 2 - 240) cx = s.map.width / 2;
  const x = cx - halfW + shake * sin(t * 106),
    y = cy - halfH + shake * cos(t * 78);
  return {
    x,
    y,
    z,
    w,
    h,
    cx,
    cy,
    right: x + w / z,
    bottom: y + h / z,
    left: (p) => (p.x - x) * z,
    top: (p) => (p.y - y) * z,
  };
}

function margins(r, b, map, cam, fore) {
  const { draw } = r,
    { time: t, zone } = b,
    W = map.width,
    H = map.height;
  const warm = zone === 1 || zone === 4;
  const shade = warm ? 0x260d2c : 0x030f25;
  if (!fore) {
    draw('px', W / 2, -226, W + 2200, 450, 0, 0.65, 0x0d334b);
    draw('px', W / 2, 1, W, 7, 0, 0.5, b.high, true);
    for (let i = 0; i < 18; i++) {
      const x = ((i + 0.5) * W) / 18;
      draw('cloud', x, 6 + sin(t * 0.72 + i) * 7, W * 0.19, 40 + sin(i + 2 * t) * 19, 0, 0.39, b.high, true);
    }
    for (const side of [-1, 1]) {
      const x = side === 1 ? W : 0;
      draw('px', x + side * 372, H / 2, 741, H + 1500, 0, 0.96, shade);
      for (let i = 0; i < Math.ceil(H / 530) + 2; i++) {
        const y = i * 530;
        draw('bank', x + side * 117, y, 766, 490, (-side * Math.PI) / 2, 0.83);
      }
    }
    draw('px', W / 2, H + 345, W + 2400, 690, 0, 1, shade);
    for (let i = 0; i < W / 650 + 2; i++) draw('bank', i * 650, H + 119, 1070, 435, 0, 1);
    return;
  }
  for (const side of [-1, 1]) {
    const x = side === 1 ? W : 0;
    if (x < cam.x - 210 || x > cam.right + 210) continue;
    for (let i = Math.max(0, Math.floor(cam.y / 158) - 2); i < (cam.bottom + 450) / 158; i++) {
      const y = i * 158,
        l = 263 + 143 * sin(i * 7.82 + side);
      const id = i % 3 === 0 ? (warm ? 2 : 1) : 0;
      r.bend('kelp' + id, x + side * 12, y, 127, l, -side * 0.21, 0.98, 36, 3.8, t * 0.84 + i, true);
      if (i % 3 === 0) draw('fan' + id, x + side * 34, y + 70, 230, 196, -side * 0.34, 0.97);
    }
  }
  if (cam.bottom > H - 168) {
    for (let i = Math.floor(cam.x / 144) - 1; i < cam.right / 144 + 2; i++) {
      const x = i * 144,
        side = i % 3 === 1 ? 1 : -1;
      const l = 183 + 93 * sin(i * 28);
      r.bend('kelp' + (warm ? 2 : 0), x, H + 40, 152 * side, l, 0.15, 0.93, 21, 3.4, t + i, true);
      if (i % 2 === 0) draw('fan' + (warm ? 2 : 1), x, H + 27, 190 * side, 177, 0.2, 0.91);
    }
  }
}
function shoalsOfStone(r, map, cam, t, b) {
  const { draw } = r;
  for (const rock of map.rocks) {
    if (!inView(cam, rock, rock.rx + 222)) continue;
    const { x, y, rx, ry, variant: k } = rock;
    const pink = map.zone === 1 || map.zone === 4;
    if (k % 2 === 0 || pink) {
      const len = ry * (pink ? 1.67 : 1.04);
      r.bend(
        'fan' + (pink ? 2 : 1),
        x + rx * 0.31,
        y - ry * 0.86 - len * 0.22,
        len * 1.3,
        len,
        0.06,
        0.93,
        12,
        4.4,
        t * 0.54 + x,
        true,
      );
    }
    if ((map.zone === 2 || map.zone === 3) && k % 2) draw('arch', x, y - ry * 0.87, 169, 189, 0.21, 0.6);
    draw('cloud', x, y + ry * 0.35, rx * 2.7, ry * 2.74, 0, 0.57, 0x010826);
    draw('light', x, y - ry * 0.83, rx * 3.1, ry * 1.32, 0, 0.15, b.glow, true);
    draw('rock' + k, x, y - ry * 0.172, rx * 2.273, ry * 3.765);
    for (let i = 0; i < 4; i++) {
      const u = 0.19 + ((k * 0.21 + 0.21 * i) % 0.66);
      const ox = x + rx * (u * 2 - 1),
        oy = y - ry * Math.sqrt(1 - (u * 2 - 1) ** 2) - 9;
      const flash = sin(1.7 * t + ox * 0.053);
      draw('light', ox, oy, 50, 45, 0, 0.37 + 0.23 * flash, pink ? alarm : cyan, true);
      draw('dot', ox, oy, 4, 4, 0, 0.73 + 0.2 * flash, pink ? amber : cyan, true);
    }
  }
}
function flows(r, map, cam, t) {
  for (const f of map.flows) {
    if (!inView(cam, f, 655)) continue;
    const a = Math.atan2(f.vy, f.vx),
      up = !!f.vy;
    const color = map.zone === 4 ? 0xffb54a : cyan;
    const span = up ? f.ry : f.rx,
      rad = up ? f.rx : f.ry;
    r.draw('cloud', f.x, f.y, 2.4 * span, rad * 2.42, a, 0.084, color, true);
    for (let i = 0; i < 29; i++) {
      const [q, g, k] = dust[i];
      const p = mod(t * (0.37 + k * 0.33) + q);
      const y = (g - 0.5) * rad * 1.52;
      const x = (p - 0.5) * 2 * span * Math.sqrt(1 - 0.84 * (y / rad) ** 2);
      const xx = f.x + x * cos(a) - y * sin(a),
        yy = f.y + x * sin(a) + y * cos(a);
      const alpha = sin(p * 3.14159) * (0.12 + 0.37 * k);
      if (i % 6 === 0) {
        for (const side of [-1, 1])
          r.draw(
            'px',
            xx + sin(a) * side * 5,
            yy - cos(a) * side * 5,
            21,
            2.3,
            a + side * 0.54,
            alpha + 0.08,
            color,
            true,
          );
      } else r.draw('cloud', xx, yy, 58, 4, a, alpha, color, true);
    }
  }
}
function barrier(r, b, s, cam) {
  const W = s.map.width,
    top = s.wall,
    t = b.time;
  if (top > cam.bottom + 280) return;
  r.draw('px', W / 2, top + 605, W + 600, 1210, 0, 0.82, 0x100c27);
  for (let i = 0; i <= 24; i++) {
    const x = (i * W) / 24;
    const y = top + 44 + 38 * sin(i * 4.43 + t * 1.66);
    r.draw('cloud', x, y, 522, 377, 0, 0.33, 0xcf2869, true);
    r.draw('vapor', x, y, 468, 309, t * 0.54 + i, 0.97, 0x1e0b32);
    r.draw('vapor', x, y + 108, 418, 450, t * 0.46 + i, 0.98, 0x0c0a23);
    r.draw('spark', x + 12 * sin(i + t), y - 121, 9, 13, 0, 0.73, 0xff5569, true);
  }
}
function lighthouse(r, s, b, meta) {
  const { x, y } = s.map.dock,
    t = b.time + 1,
    progress = clamp(s.lit / meta.quota, 0, 1),
    size = 174;
  const rise = s.map.zone === 5;
  const col = s.finish || rise ? 0xffdd8b : 0x5af6dc;
  const radius = DOCK_RADIUS;
  if (!rise) {
    const yy = y - 119 + sin(t) * 4;
    for (let i = 0; i < 11; i++) r.draw('chain', x, yy - 40 - i * 79, 20, 81);
  }
  r.draw('cloud', x, y, radius * 2.78, radius * 2.78, 0, 0.29, col, true);
  r.draw('ring', x, y, radius * 2.06, radius * 2.06, 0, 0.35, col, true);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU + t * 0.066,
      active = i < 64 * progress;
    const d = radius + 1;
    r.draw(
      i % 8 === 0 ? 'spark' : 'px',
      x + cos(a) * d,
      y + sin(a) * d,
      i % 8 === 0 ? 13 : 2.6,
      i % 8 === 0 ? 18 : 7,
      a - Math.PI / 2,
      active ? 0.99 : 0.57,
      active ? amber : col,
      true,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (t * 0.32 + i / 3) % 1,
      l = 2 * radius * a;
    r.draw('ring', x, y, l, l, 0, 0.52 * sin(Math.PI * a), col, true);
  }
  if (rise) {
    r.draw('ray', x, y - 194, 550, 841, 0, 1, 0xffefb5, true);
    r.draw('arch', x, y + 22, 377, 434, 0, 0.91);
    r.draw('light', x, y, 653, 653, 0, 1, 0xffc95b, true);
    r.draw('spark', x, y, 114, 189, 0.015, 0.98, 0xfff6d1, true);
  } else {
    // Revolving signal beams sweep behind the lens.
    for (let i = 0; i < 2; i++) {
      const a = sin(0.45 * t) * 0.46 + i * Math.PI;
      r.draw('beam', x + cos(a) * 194, y + sin(a) * 194, 393, 128, a, 0.36, amber, true);
    }
    drawBeacon(r.draw, x, y + 4 * sin(t), size, t, progress);
    r.draw('light', x, y, 184, 184, 0, 0.36 + 0.17 * sin(t * 1.34), amber, true);
  }
}
function drawGifts(r, s, t, cam) {
  for (const g of s.gifts) {
    if (!inView(cam, g)) continue;
    const { x, kind } = g,
      y = g.y + 5 * sin(x + t * 2);
    if (kind === 1) continue;
    if (kind === 2) {
      r.draw('light', x, y, 226, 226, 0, 0.72, 0x76ffd8, true);
      r.draw('ring', x, y, 91, 36, 0, 0.88, cyan, true);
      r.draw('spark', x, y, 26, 52, 0, 0.97, white, true);
    } else {
      r.draw('light', x, y, 152, 152, 0, 0.54, cyan, true);
      r.draw('bubble', x, y, 49, 49, 0.1, 0.97);
      r.draw('ring', x, y, 20, 20, 0, 0.83, white);
      r.draw('px', x, y - 2.6, 2, 7, 0, 0.91, white);
      r.draw('px', x + 2.35, y + 1.4, 6, 2, 0.56, 0.91, white);
    }
  }
}
function fauna(r, s, cam, t) {
  let danger = 0;
  for (const f of s.foes) {
    if (!inView(cam, f, 600)) continue;
    const { x, y, kind, mode, stun } = f;
    const d = Math.sqrt(dist2(f, s.me)),
      angry = mode === 1 || mode === 2;
    if (!stun) danger = Math.max(danger, clamp(1 - d / (kind ? 520 : 261), 0, 1) * (angry ? 1 : 0.72));
    if (kind) {
      const dir = angry ? f.dx : f.vx * 0.013;
      const tilt = angry ? clamp(f.dy, -1, 1) * 0.92 : clamp(f.vy * 0.004, -0.42, 0.42);
      if (mode === 1) {
        const heat = clamp(1 - f.timer, 0, 1);
        for (let i = 0; i < 16; i++) {
          const along = 68 + 32 * i + mod(t * 3) * 28;
          r.draw(
            'cloud',
            x + f.dx * along,
            y + f.dy * along,
            32,
            5,
            Math.atan2(f.dy, f.dx),
            0.41 + heat * 0.39,
            alarm,
            true,
          );
        }
        r.draw('echo', x, y, 235 - 120 * heat, 235 - 120 * heat, 0, 0.78, alarm, true);
      }
      if (mode === 2)
        r.draw('cloud', x - f.dx * 60, y - f.dy * 60, 340, 65, Math.atan2(f.dy, f.dx), 0.45, alarm, true);
      r.draw('light', x, y, 282, 260, 0, angry ? 0.58 : 0.19, alarm, true);
      drawAngler(r.draw, x, y, 137, t + f.id, { facing: dir >= 0 ? 1 : -1, tilt, rage: angry ? 1 : 0 });
    } else {
      if (angry && !stun) {
        const rad = mode === 1 ? 199 : 199 + sin(t * 18) * 5;
        r.draw('echo', x, y, rad, rad, 0, mode === 1 ? 0.49 : 0.9, alarm, true);
        if (mode === 2) r.draw('cloud', x, y, 201, 201, 0, 0.48, alarm, true);
      }
      r.draw('light', x, y, 187, 172, 0, 0.39, 0xff4779, true);
      drawJelly(r.draw, x, y, 71, t + f.id);
    }
    if (stun) {
      r.draw('cloud', x, y, kind ? 151 : 86, kind ? 82 : 107, 0, 0.51, 0x0c5482);
      for (let i = 0; i < 3; i++)
        r.draw(
          'spark',
          x + 28 * cos(t * 5 + i * 2.1),
          y - (kind ? 53 : 42) + sin(t * 5 + i * 2.1) * 7,
          11,
          17,
          0,
          1,
          cyan,
          true,
        );
    }
  }
  return danger;
}
function lights(r, s, cam, t) {
  const me = s.me;
  for (const a of s.stars) {
    if (!inView(cam, a, 240)) continue;
    const { x, rare, owner } = a,
      y = a.y + (owner ? 2 : 6) * sin(a.id + t * 1.86);
    if (owner) {
      const p = a.order
        ? s.stars.find((b) => b.owner === owner && b.order === a.order - 1)
        : s.players.find((p) => p.id === owner);
      if (p) {
        const dx = x - p.x,
          dy = y - p.y,
          len = hypot(dx, dy),
          depth = Math.max(0, 67 - len) * 0.45;
        let prev = p;
        for (let i = 1; i <= 8; i++) {
          const u = i / 8;
          const next = { x: p.x + u * dx, y: p.y + u * dy + sin(u * Math.PI) * (5 * sin(t * 4.5 + x) + depth) };
          r.line(prev, next, 3.1, amber, 0.67, true);
          if (i % 2 === 0) r.draw('light', next.x, next.y, 21, 21, 0, 0.68, amber, true);
          prev = next;
        }
      }
    }
    const size = owner ? 39 : rare ? 62 : 51;
    if (a.woven) {
      const v = 1.6 * t + a.id;
      for (const f of [-1, 1])
        r.draw(
          'spark',
          x + f * size * 0.6 * cos(v),
          y + f * size * 0.52 * sin(v),
          14,
          20,
          -0.13,
          0.91,
          cyan,
          true,
        );
    }
    if (a.passed) r.draw('ring', x, y, size * 1.22, size * 1.22, 0, 0.81, cyan, true);
    sparkle(r, x, y, size, t + 1.74 * a.id);
    if (rare) {
      r.draw('ring', x, y, 1.43 * size, 1.43 * size, 0, 0.64, amber, true);
      for (let i = 0; i < 5; i++) {
        const v = (i * TAU) / 5 + t * 0.71;
        r.draw('spark', x + cos(v) * size * 0.7, y + sin(v) * size * 0.7, 17, 21, v, 0.92, amber, true);
      }
    }
    if (
      !owner &&
      !me.down &&
      near(a, me, rangeOf(me)) &&
      capacityOf(me) > me.count &&
      !crossesRock(a, me, s.map.rocks)
    ) {
      const size = 86 + 6 * sin(4 * t);
      r.draw('echo', x, y, size, size, 0, me.pulse ? 0.29 : 0.85, cyan, true);
    }
    drawStar(r.draw, x, y, size, t + a.id);
  }
}
function ship(r, p, s, t, own) {
  const { x, y, paint, dir, tilt } = p;
  const tone = tint(paint),
    width = own ? 94 : 88;
  const velo = hypot(p.vx, p.vy),
    thrust = Math.min(1, velo / 290);
  if (!p.online || p.escaped) return;
  const dy = 2.7 * sin(t * 1.66 + p.id);
  const ang = p.down ? 0.94 : tilt + 0.026 * sin(t * 2.17);
  r.draw('cloud', x, y + 9, 159, 117, 0, 0.52, 0x060c23);
  if (!p.down) {
    r.draw('light', x, y, 238, 202, 0, 0.24, tone, true);
    if (p.ember > 0) {
      r.draw('light', x, y, 217, 206, 0, 0.71, amber, true);
      for (let i = 0; i < 17; i++) {
        const u = (i / 17 + t * 0.91) % 1;
        r.draw(
          'spark',
          x - p.vx * u * 0.28 + 34 * cos(i * 27 + t),
          y - 68 * u - p.vy * u * 0.26 + 29 * sin(i * 7),
          14 * (1 - u),
          19 * (1 - u),
          i + t,
          1 - u,
          i % 2 ? 0xff844b : amber,
          true,
        );
      }
    }
    if (p.dash > 0) {
      const a = Math.atan2(p.dy, p.dx);
      for (let i = 0; i < 4; i++)
        r.draw(
          'cloud',
          x - p.dx * (44 + 14 * i),
          y - p.dy * (44 + 14 * i),
          178,
          31 + i * 11,
          a,
          0.43,
          tone,
          true,
        );
    }
    foam(r, x, y + dy, width, dir, ang, t, 0.23 + thrust * 0.98);
    lamp(r, x, y + dy, width, dir, ang, 0.58 + thrust * 0.14);
  } else {
    r.draw('light', x, y, 215, 215, 0, 0.56 + 0.22 * cos(t * 7), alarm, true);
  }
  drawSub(r.draw, x, y + dy, width, t + p.id * 0.37, {
    paint,
    facing: dir,
    tilt: ang,
    thrust: p.down ? 0 : thrust,
  });
  if (p.safe > 0.01 || p.down) {
    const col = p.down ? alarm : p.ember > 0 ? amber : cyan;
    r.draw('bubble', x, y, 112, 112, 0.03, p.down ? 1 : 0.57, col);
    r.draw('ring', x, y, 107, 107, 0, 0.44 + 0.29 * cos(t * 4), col, true);
  }
  if (own && !p.down) {
    r.draw('spark', x, y - 48 + 3 * sin(t * 3), 17, 19, 0.01, 0.95, 0xffefb8, true);
  }
}
export class Dive {
  wakes = new Map();
  bursts = [];
  echoes = [];
  marks = [];
  passes = [];
  shock = 0;
  hit = 0;
  cam = null;
  time = 0;
  last = 0;
  clear() {
    this.wakes.clear();
    this.bursts = [];
    this.echoes = [];
    this.marks = [];
    this.passes = [];
    this.shock = 0;
    this.hit = 0;
    this.cam = null;
    this.last = 0;
    this.time = 0;
  }
  pulse(x, y, size, color, duration = 0.77) {
    this.echoes.push({ x, y, size, color, duration, age: 0 });
    if (this.echoes.length > 26) this.echoes.shift();
  }
  spray(x, y, size, color, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        d = size * (0.22 + Math.random() * 0.92);
      this.bursts.push({
        x,
        y,
        vx: cos(a) * d,
        vy: sin(a) * d,
        age: 0,
        life: 0.36 + Math.random() * 0.58,
        color,
        k: 7 + Math.random() * 18,
        kind: i % 3,
      });
    }
    if (this.bursts.length > 320) this.bursts.splice(0, this.bursts.length - 320);
  }
  handle(e, self, sound, frame) {
    const [type, id, x, y, a, b] = e;
    const me = frame.players.find((p) => p.id === self);
    if (!me) return;
    const nearMe = me.id === id && !['hook', 'stun', 'drop', 'charge', 'bite'].includes(type);
    const own = nearMe || (['hook', 'drop'].includes(type) && a === self);
    const d = hypot(me.x - x, me.y - y);
    const amp = own ? 1 : Math.max(0, 1 - d / 1125) ** 1.55;
    const global =
      type === 'bank' ||
      type === 'lastLight' ||
      (type === 'weave' && a === self) ||
      type === 'gate' ||
      type === 'ping' ||
      type === 'down' ||
      type === 'combo' ||
      type === 'revive';
    const instant = (type === 'boost' || type === 'pulse') && own && performance.now() - this.last < 600;
    if (!instant && !special.has(type) && (amp > 0.04 || global))
      sound.play(
        type,
        clamp((x - me.x) / 645, -0.94, 0.94),
        Math.max(global ? 0.46 : 0, amp),
        type === 'hook' ? b : a,
      );
    if (type === 'calfWake' || type === 'calfHome' || type === 'calfCall') {
      const home = type === 'calfHome';
      const guide = (home ? b : a) === self;
      const gain = Math.max(guide ? 0.92 : type === 'calfCall' ? 0 : 0.55, amp);
      if (gain > 0.05) sound.play(type, clamp((x - me.x) / 760, -0.72, 0.72), gain);
      this.pulse(x, y, home ? 393 : 218, 0xffb299, home ? 1.27 : 0.82);
      this.spray(x, y, home ? 287 : 152, amber, home ? 55 : 15);
      if (home) this.pulse(x, y, 215, white, 0.89);
    }
    if (type === 'relic' || type === 'mirrorIn') {
      const col = RELICS[type === 'mirrorIn' ? 2 : a].hue;
      this.pulse(x, y, 436, col, 1.1);
      this.pulse(x, y, 213, white, 0.84);
      this.spray(x, y, 325, col, 56);
      if (type === 'mirrorIn') {
        if (!own && amp > 0.05) sound.play('mirror', clamp((x - me.x) / 645, -0.8, 0.8), 0.61 * amp);
      } else {
        if (a === 2 && own) this.cam = null;
        if (a !== 2 || own || amp > 0.05)
          sound.play(
            ['', 'pickup', 'mirror', 'gate', 'duet'][a],
            clamp((x - me.x) / 1300, -0.8, 0.8),
            own ? 0.94 : a === 2 ? 0.61 * amp : 0.61,
          );
      }
    }
    if (type === 'pass') {
      this.passes.push({ x, y, to: a, age: 0 });
      this.spray(x, y, 133, amber, 14);
      sound.play('hook', 0, a === self || own ? 0.89 : 0.39, 2);
    }
    if (type === 'lock') {
      this.pulse(x, y, 164, cyan);
      sound.play('lock', 0, 0.82);
    }
    if (type === 'omen') sound.play('alert', a * -0.57, 0.73);
    if (type === 'rush') sound.play('rush', a * -0.52, 0.81);
    if (type === 'pearl' || type === 'counter') {
      this.spray(x, y, 411, amber, 74);
      this.pulse(x, y, 447, cyan, 1.3);
      this.pulse(x, y, 270, amber, 0.94);
      this.shock = Math.max(this.shock, 5 * amp);
      sound.play(type === 'pearl' ? 'gate' : 'duet', 0, 0.91);
    }
    if (type === 'pulse' || type === 'duet') {
      if (!instant || type === 'duet')
        this.pulse(x, y, type === 'duet' ? b : a, type === 'duet' ? amber : cyan);
      if (type === 'duet') {
        this.spray(x, y, 340, amber, 56);
        this.shock = Math.max(this.shock, 4 * amp);
      }
    }
    if (type === 'ping' || type === 'down') {
      const col = type === 'down' || a ? alarm : cyan;
      this.pulse(x, y, 176, col, 1.16);
      this.marks.push({ x, y, id, col, age: 0, help: col === alarm });
    }
    if (type === 'weave') {
      this.spray(x, y, 306, cyan, 29);
      this.pulse(x, y, 224, cyan, 0.8);
      this.pulse(x, y, 124, amber, 0.56);
    }
    if (type === 'lastLight') this.pulse(x, y, 450, amber, 1.34);
    if (type === 'hook') {
      this.spray(x, y, 208, amber);
      this.pulse(x, y, 60, amber, 0.51);
    }
    if (type === 'bank' || type === 'gate') {
      this.spray(x, y, 402, amber, type === 'gate' ? 81 : 53);
      this.pulse(x, y, 333, amber, 1.23);
      this.shock = Math.max(this.shock, amp * 3);
    }
    if (type === 'hit' || type === 'down') {
      this.spray(x, y, 286, alarm, 32);
      if (own) {
        this.shock = 11;
        this.hit = 1;
      }
    }
    if (type === 'pickup' || type === 'revive' || type === 'heal') {
      this.spray(x, y, 177, cyan);
      this.pulse(x, y, 106, cyan, 0.67);
    }
    if (type === 'boost' || type === 'stun') this.spray(x, y, 130, cyan, 13);
  }
  local(u, p, sound) {
    if (!p || p.down || p.escaped) return;
    if (u.a & 1 && p.pulse < 0.02) {
      this.pulse(p.x, p.y, rangeOf(p), cyan);
      sound.play('pulse');
      this.last = performance.now();
    }
    if (u.a & 2 && p.boost < 0.02) {
      sound.play('boost');
      this.last = performance.now();
    }
  }
  animate(dt) {
    this.shock *= Math.exp(-dt * 11);
    this.hit = Math.max(0, this.hit - 1.6 * dt);
    for (const a of this.bursts) {
      const k = Math.exp(-dt * 2);
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.vx *= k;
      a.vy = a.vy * k - 61 * dt;
      a.age += dt;
    }
    this.bursts = this.bursts.filter((a) => a.age < a.life);
    this.echoes = this.echoes.filter((a) => (a.age += dt) < a.duration);
    this.passes = this.passes.filter((a) => (a.age += dt) < 0.67);
    this.marks = this.marks.filter((a) => (a.age += dt) < 3);
  }
  drawFx(r) {
    for (const p of this.echoes) {
      const k = p.age / p.duration,
        sz = p.size * 2 * (1 - (1 - k) ** 2.4);
      r.draw('echo', p.x, p.y, sz, sz, 0, 1 - k ** 1.5, p.color, true);
      r.draw('cloud', p.x, p.y, sz, sz, 0, 0.26 * (1 - k), p.color, true);
      r.draw('ring', p.x, p.y, sz * 0.78, sz * 0.78, 0, 0.46 * (1 - k), p.color, true);
    }
    for (const a of this.bursts) {
      const k = a.age / a.life,
        S = a.k * (1 - k * 0.63);
      r.draw(['bubble', 'spark', 'cloud'][a.kind], a.x, a.y, S, S, k * 2, 1 - k * k, a.color, true);
      if (r.quality > 0) r.draw('light', a.x, a.y, S * 3.5, S * 3.5, 0, 0.44 * (1 - k), a.color, true);
    }
  }
  render(r, s, meta, prefs, dt) {
    const me = s.me;
    if (!me) return;
    if (meta.paused) dt = 0;
    this.time += dt;
    const t = this.time;
    this.animate(dt);
    const v = (this.cam = getView(r, s, prefs, t, dt, this.cam, prefs.still ? 0 : this.shock));
    const map = s.map,
      rise = map.zone === 5;
    const b = ocean(
      map.zone,
      t,
      v.cx - map.width / 2,
      v.cy,
      clamp(v.cy / map.height, 0, 1),
      0.51 - ((v.cx - map.width / 2) / map.width) * 0.41,
      prefs.still,
    );
    b.hurt = this.hit + (me.down > 0 ? 0.5 : 0);
    if (map.tide === 2) b.depth = Math.min(0.99, b.depth + 0.42);
    backdrop(r, b);
    r.view(v.x, v.y, v.z);
    if (rise) {
      showWhale(r, map.width * 0.16 + 48 * sin(t * 0.4), v.cy - 286 + 119 * cos(t * 0.42), 1420, t, 0.47, 0.59);
      barrier(r, b, s, v);
    }
    margins(r, b, map, v, false);
    flows(r, map, v, t);
    shoalsOfStone(r, map, v, t, b);
    margins(r, b, map, v, true);
    if (inView(v, map.dock, 540)) lighthouse(r, s, b, meta);
    drawGifts(r, s, t, v);
    treasure(r, s, t, v);
    relics(r, s, t, v);
    if (s.calf && inView(v, s.calf, 244)) escort(r, s, t, prefs.still);
    const danger = Math.max(fauna(r, s, v, t), guardian(r, s, t, v));
    threads(r, s, t, prefs.still);
    paintWakes(r, s, this.wakes, t, prefs.still);
    lights(r, s, v, t);
    for (const p of s.players) if (p.id !== me.id && inView(v, p, 393)) ship(r, p, s, t, false);
    if (!rise && prefs.range && !me.down && !me.escaped) {
      r.draw(
        'ring',
        me.x,
        me.y,
        rangeOf(me) * 2.05,
        rangeOf(me) * 2.05,
        0,
        me.pulse ? 0.055 : 0.143,
        cyan,
        true,
      );
    }
    relayGlow(r, this.passes, s, t);
    ship(r, me, s, t, true);
    if (map.tide === 2) {
      r.draw(
        'edge',
        me.x,
        me.y,
        Math.max(1080, (v.w / v.z) * 1.35),
        Math.max(988, (v.h / v.z) * 1.42),
        0,
        0.92,
        0x080329,
      );
    }
    this.drawFx(r);
    r.view();
    dustCloud(r, b, Math.min(1.1, Math.max(0.7, r.h / 860)), rise ? 1.4 : 1);
    haze(r, b);
    return { danger, depth: b.depth, hurt: this.hit, cam: v };
  }
}
