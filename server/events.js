import { STEP } from '../shared/motion.js';
import { clamp, near } from '../shared/math.js';

export function initEncounters(g) {
  const prize = g.gifts.find((a) => a.kind === 1);
  g.shell = prize ? { x: prize.x, y: prize.y, by: 0, open: false, until: 0 } : null;
  g.warden =
    g.stage === 3 && g.zone !== 5
      ? {
          x: -350,
          y: g.map.height * 0.58,
          dir: g.seed & 1 ? 1 : -1,
          mode: 0,
          timer: 7,
          pace: 0,
          round: 0,
        }
      : null;
}
function rest(g) {
  const w = g.warden;
  w.mode = 0;
  w.timer = [15, 10, 6][g.skill];
}
// The glide is a visible commitment. First a lane lights up for 2.4s,
// then the guardian emerges and crosses it. Terrain is in a nearer layer.
export function stepWarden(g) {
  const w = g.warden;
  if (!w) return;
  w.timer -= STEP;
  if (w.mode === 0 && w.timer <= 0) {
    const exposed = g.players.filter((p) => p.online && !p.down && !p.escaped && !near(p, g.map.dock, 225));
    if (!exposed.length) {
      w.timer = 0.6;
      return;
    }
    const p = exposed.sort((a, b) => b.count - a.count)[w.round % exposed.length];
    w.y = clamp(p.y + p.vy * 0.45, 650, g.map.height - 171);
    w.dir = -w.dir;
    w.x = w.dir === 1 ? -280 : g.map.width + 280;
    w.timer = [2.92, 2.38, 1.92][g.skill];
    w.pace = [674, 834, 968][g.skill];
    w.mode = 1;
    w.round++;
    g.emit('omen', { x: p.x, y: w.y }, w.dir);
  } else if (w.mode === 1 && w.timer <= 0) {
    w.mode = 2;
    w.timer = (g.map.width + 560) / w.pace;
    g.emit('rush', w, w.dir);
  } else if (w.mode === 2) {
    w.x += w.dir * w.pace * STEP;
    for (const p of g.players) {
      if (!p.online || p.down || p.escaped || p.safe > 0 || p.dash > 0 || near(p, g.map.dock, 184)) continue;
      if (((p.x - w.x - 23 * w.dir) / 145) ** 2 + ((p.y - w.y) / 86) ** 2 < 1) g.hit(p, w);
    }
    if (w.timer <= 0) rest(g);
  } else if (w.mode === 3 && w.timer <= 0) rest(g);
}
export function counter(g, p, hit) {
  const w = g.warden;
  if (!w || w.mode !== 2 || !near(w, p, hit.r + 84)) return;
  w.mode = 3;
  w.timer = 2.35;
  const pts = hit.other ? 720 : 320;
  g.score += pts;
  p.blocks++;
  if (hit.other) hit.other.blocks++;
  g.emit('counter', w, pts, p.id);
}
