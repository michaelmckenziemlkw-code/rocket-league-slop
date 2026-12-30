import { HULL } from './motion.js';
import { TAU, dist2, crossesRock, ellipse, mix } from './math.js';
// Visibility graph around the reefs. Used for the direction indicator and
// by the independent input drivers in the long-play tests. Never steers a player.
const distance = (a, b) => Math.sqrt(dist2(a, b));
const graphCache = new WeakMap();
function graphFor(map) {
  if (graphCache.has(map)) return graphCache.get(map);
  const points = [];
  for (const c of map.rocks) {
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10;
      const x = c.x + Math.cos(a) * (c.rx + 40) * 1.072,
        y = c.y + Math.sin(a) * (c.ry + 40) * 1.072;
      if (x > 31 && y > 31 && x < map.width - 31 && y < map.height - 31) points.push({ x, y });
    }
  }
  const edges = points.map(() => []);
  for (let i = 0; i < points.length; i++) {
    for (let j = 0; j < i; j++) {
      const cost = distance(points[i], points[j]);
      if (cost > 1120 || crossesRock(points[i], points[j], map.rocks, 29)) continue;
      edges[i].push([j, cost]);
      edges[j].push([i, cost]);
    }
  }
  const graph = { points, edges };
  graphCache.set(map, graph);
  return graph;
}
export function waypoint(map, from, to) {
  if (!to || !crossesRock(from, to, map.rocks, 26)) return to;
  // A diver may be exactly on a collision boundary. Dropped lights can be
  // closer still. Keep a little room for rounding on the way out and pick
  // an accessible point near any such destination.
  for (const rock of map.rocks) {
    const d = Math.sqrt(ellipse(to, rock, HULL + 5));
    if (d < 1)
      to =
        d < 1e-4
          ? { x: rock.x, y: rock.y - rock.ry - HULL - 5 }
          : { x: rock.x + (to.x - rock.x) / d, y: rock.y + (to.y - rock.y) / d };
  }
  const { points, edges } = graphFor(map);
  const visited = new Uint8Array(points.length),
    prev = new Int32Array(points.length).fill(-1);
  const costs = points.map((p) =>
    crossesRock(from, p, map.rocks, HULL - 0.75) ? Infinity : distance(from, p),
  );
  const left = points.map((p) => distance(to, p));
  for (let k = 0; k < points.length; k++) {
    let idx = -1,
      score = Infinity;
    for (let i = 0; i < points.length; i++) {
      const guess = costs[i] + left[i];
      if (!visited[i] && guess < score) {
        score = guess;
        idx = i;
      }
    }
    if (idx < 0) break;
    if (!crossesRock(points[idx], to, map.rocks, 25)) {
      let after = to;
      while (prev[idx] !== -1) {
        after = points[idx];
        idx = prev[idx];
      }
      const first = points[idx];
      // Look through a corner instead of orbiting a point under the hull.
      const d = distance(from, first);
      if (d < 75) {
        const k = Math.min(1, (90 - d) / Math.max(1, distance(first, after)));
        const ahead = { x: mix(first.x, after.x, k), y: mix(first.y, after.y, k) };
        if (!crossesRock(from, ahead, map.rocks, HULL - 0.75)) return ahead;
      }
      return first;
    }
    visited[idx] = 1;
    for (const [next, c] of edges[idx])
      if (costs[idx] + c < costs[next]) {
        costs[next] = costs[idx] + c;
        prev[next] = idx;
      }
  }
  return to;
}

// Assign nearby, distinct suggestions to searching pilots. No reservations
// are written to the game. A close pickup is always preferable to sending
// someone across the entire map just to avoid a teammate.
export function suggestLight(world, pilot) {
  const available = world.stars.filter((s) => s.owner === 0);
  if (!available.length) return undefined;
  const crew = world.players.filter((p) => p.online && !p.escaped && !p.down && !p.count);
  const local = crew.findIndex((p) => p.id === pilot.id);
  if (local < 0) return undefined;
  const picks = crew.map((p) =>
    available
      .map((s) => {
        const d = distance(p, s);
        const detour = d < 1000 && crossesRock(p, s, world.map.rocks, 18) ? 162 : 0;
        return { s, id: p.id, cost: d + detour - (s.rare ? 36 : 0) };
      })
      .sort((a, b) => a.cost - b.cost || a.s.id - b.s.id),
  );
  const nearest = picks[local][0];
  if (crew.length === 1) return nearest.s;
  const used = new Set();
  const waiting = new Set(picks.keys());
  while (waiting.size) {
    let pick, owner;
    for (const i of waiting) {
      const first = picks[i][0];
      const other = picks[i].find(({ s }) => !used.has(s.id));
      const q = other && other.cost <= Math.max(first.cost + 375, first.cost * 1.52) ? other : first;
      if (!pick || q.cost < pick.cost || (q.cost === pick.cost && q.id < pick.id)) {
        pick = q;
        owner = i;
      }
    }
    if (owner === local) return pick.s;
    waiting.delete(owner);
    used.add(pick.s.id);
  }
  return nearest.s;
}
