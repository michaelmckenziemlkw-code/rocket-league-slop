import { clamp, dist2, near, mix, crossesRock, unit } from '../shared/math.js';
import { STEP, slide, DOCK_RADIUS } from '../shared/motion.js';

function roam(m, x, y) {
  m.vx = mix(m.vx, clamp((x - m.x) * 1.45, -118, 118), 0.057);
  m.vy = mix(m.vy, clamp((y - m.y) * 1.45, -98, 98), 0.057);
}
function targetFor(g, m) {
  let target,
    score = Infinity;
  for (const p of g.players) {
    if (!p.online || p.down || p.escaped || near(p, g.map.dock, DOCK_RADIUS + 42)) continue;
    const d = dist2(m, p);
    const aggro = 1 + 0.22 * p.count + 0.14 * (p.echo > g.time - 2);
    if (
      d / aggro ** 2 < Math.min(score, (398 + g.stage * 28 + g.skill * 48) ** 2) &&
      !crossesRock(m, p, g.map.rocks, 8)
    ) {
      score = d / aggro ** 2;
      target = p;
    }
  }
  return target;
}
// Mode 0 patrol, 1 line up, 2 lunge, 3 recovery. An attack has a
// committed direction, with time to see the warning and dodge sideways.
function hunt(g, m, t) {
  const v = [0.78, 1, 1.12][g.skill];
  if (m.mode === 0) {
    roam(m, m.home.x + Math.sin(t * 0.57) * 264, m.home.y + Math.cos(t * 0.99) * 91);
    if (m.timer <= 0 && g.time > 3) {
      const p = targetFor(g, m);
      if (p) {
        const dir = unit(p.x + p.vx * 0.29 - m.x, p.y + p.vy * 0.29 - m.y);
        m.mode = 1;
        m.timer = 1.02 / v;
        m.dx = dir.x;
        m.dy = dir.y;
        g.emit('charge', m, p.id);
      }
    }
  } else if (m.mode === 1) {
    m.vx = mix(m.vx, -m.dx * 56, 0.18);
    m.vy = mix(m.vy, -m.dy * 56, 0.18);
    if (m.timer <= 0) {
      m.mode = 2;
      m.timer = 0.71 / v;
      m.vx = m.dx * 791 * v;
      m.vy = m.dy * 791 * v;
      g.emit('bite', m);
    }
  } else {
    if (m.mode === 2 && (m.timer <= 0 || Math.hypot(m.vx, m.vy) < 425 || near(m, g.map.dock, 187))) {
      m.mode = 3;
      m.timer = 1.95 / v;
    }
    if (m.mode === 3) {
      m.vx *= 0.89;
      m.vy *= 0.89;
      if (m.timer <= 0) {
        m.mode = 0;
        m.timer = 0.36;
      }
    }
  }
}
export function moveFoes(g) {
  const { map } = g;
  for (const m of g.foes) {
    m.timer -= STEP;
    m.stun = Math.max(0, m.stun - STEP);
    if (m.stun > 0) {
      m.vx *= 0.935;
      m.vy *= 0.935;
    } else {
      const t = g.time + m.phase;
      if (!m.kind) {
        roam(m, m.home.x + Math.cos(0.74 * t) * 107, m.home.y + Math.sin(1.13 * t) * 85);
        // A short expansion, preceded by a bright but harmless warning.
        const w = t % 4.8;
        m.mode = w > 4 ? 2 : w > 3.18 ? 1 : 0;
        m.timer = 4.8 - w;
      } else hunt(g, m, t);
    }
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
    slide(m, map, m.kind ? 38 : 29);
    if (m.stun > 0) continue;
    if (m.kind && m.mode !== 2) continue;
    for (const p of g.players) {
      if (!p.online || p.down || p.escaped || p.safe > 0 || p.dash > 0 || near(p, map.dock, DOCK_RADIUS))
        continue;
      if (near(p, m, m.kind ? 62 : m.mode === 2 ? 98 : 47)) {
        g.hit(p, m);
        if (m.kind) {
          m.mode = 3;
          m.timer = 2;
          break;
        }
      }
    }
  }
}
