import { clamp, mix } from './math.js';
export const STEP = 1 / 60;
export const HULL = 24;
export const DOCK_RADIUS = 138;
export const PULSE_RANGE = 210;
export const SONAR = 1,
  DASH = 2,
  CALL = 4;
export const rangeOf = (p) => PULSE_RANGE + (p.mods & 1 ? 80 : 0);
export const chargeOf = (p) => (p.mods & 2 ? 1.65 : 2.55) * (p.tide === 3 ? 0.62 : 1);
export const boostOf = (p) => (p.ember > 0 ? 0.49 : p.mods & 4 ? 1.65 : 2.85);
export const capacityOf = (p) => (p.mods & 8 ? 4 : 3);
export const lifeOf = (p) => (p.mods & 16 ? 5 : 3);
export const IDLE = Object.freeze({ x: 0, y: 0, a: 0 });
export function createBody(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    dir: 1,
    tilt: 0,
    boost: 0,
    ember: 0,
    dash: 0,
    dx: 1,
    dy: 0,
    pulse: 0,
    mods: 0,
    count: 0,
    down: 0,
  };
}
// Slide along the normal of a submerged shelf. The client runs the same
// fixed-step integrator as the room, including impulses and local currents.
export function slide(p, map, r = HULL, bounce = 0.07) {
  const { width: w, height: h, rocks } = map;
  if (p.x < r || p.x > w - r) {
    p.x = clamp(p.x, r, w - r);
    p.vx *= -bounce;
  }
  if (p.y < r || p.y > h - r) {
    p.y = clamp(p.y, r, h - r);
    p.vy *= -bounce;
  }
  for (const rock of rocks) {
    const x = p.x - rock.x,
      y = p.y - rock.y,
      rx = rock.rx + r,
      ry = rock.ry + r;
    if (Math.abs(x) >= rx || Math.abs(y) >= ry) continue;
    const f = (x / rx) ** 2 + (y / ry) ** 2;
    if (f >= 1) continue;
    if (f < 1e-8) {
      p.y = rock.y - ry;
      continue;
    }
    const gx = x / (rx * rx),
      gy = y / (ry * ry),
      ll = gx * gx + gy * gy;
    // Tangent-plane projection, with radial fallback for a deep overlap.
    if (f > 0.62) {
      const c = (1 - f) / (2 * ll);
      p.x += gx * c;
      p.y += gy * c;
    } else {
      const j = 1 / Math.sqrt(f);
      p.x = rock.x + x * j;
      p.y = rock.y + y * j;
    }
    const impact = (p.vx * gx + p.vy * gy) / ll;
    if (impact < 0) {
      p.vx -= (1 + bounce) * gx * impact;
      p.vy -= (1 + bounce) * gy * impact;
    }
  }
}
export function steer(p, u, map, dt = STEP) {
  p.ember = Math.max(0, (p.ember || 0) - dt);
  p.boost = Math.max(0, p.boost - dt);
  p.dash = Math.max(0, p.dash - dt);
  p.pulse = Math.max(0, p.pulse - dt);
  let x = u.x,
    y = u.y;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  if (Math.abs(x) > 0.08) p.dir = x < 0 ? -1 : 1;
  if (u.a & DASH && p.boost <= 0) {
    const n = Math.hypot(x, y);
    p.dx = n > 0.1 ? x / n : p.dir;
    p.dy = n > 0.1 ? y / n : 0;
    p.boost = boostOf(p);
    p.dash = 0.205;
  }
  let vx = 0,
    vy = 0;
  for (const c of map.flows) {
    const d = ((p.x - c.x) / c.rx) ** 2 + ((p.y - c.y) / c.ry) ** 2;
    if (d < 1) {
      const f = Math.min(1, 2 * (1 - d)) * (map.tide === 1 ? 1.65 : 1);
      vx += c.vx * f;
      vy += c.vy * f;
    }
  }
  if (p.dash > 0) {
    const force = map.tide === 1 ? 1010 : 785;
    p.vx = p.dx * force;
    p.vy = p.dy * force;
  } else {
    const speed = (p.mods & 32 ? 357 : 305) * (1 - Math.min(0.33, p.count * (p.mods & 8 ? 0.04 : 0.09)));
    const f = 1 - Math.exp(-dt * (len < 0.08 ? 6.6 : 8.7));
    p.vx = mix(p.vx, vx + speed * x, f);
    p.vy = mix(p.vy, vy + speed * y, f);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  slide(p, map);
  p.tilt = mix(p.tilt, Math.atan2(p.vy, Math.max(145, Math.abs(p.vx))) * 0.63, 1 - Math.exp(-dt * 9.5));
}
export function trail(star, lead, i, dt = STEP) {
  const x = lead.x - star.x,
    y = lead.y - star.y,
    d = Math.hypot(x, y) || 1;
  const rest = i ? 50 : 68;
  const spring = ((d - rest) * (i ? 65 : 52)) / d;
  const drag = Math.exp(-dt * 7.7);
  star.vx = (star.vx + (x * spring + lead.vx * 2.7) * dt) * drag;
  star.vy = (star.vy + (y * spring + lead.vy * 2.7) * dt) * drag;
  star.x += star.vx * dt;
  star.y += star.vy * dt;
  const max = rest + 67;
  if (d > max) {
    star.x = lead.x - (x * max) / d;
    star.y = lead.y - (y * max) / d;
  }
}
