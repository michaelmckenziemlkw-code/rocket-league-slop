import { TAU, dist2, crossesRock } from './math.js';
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
  const { points, edges } = graphFor(map);
  const visited = new Uint8Array(points.length),
    prev = new Int32Array(points.length).fill(-1);
  const costs = points.map((p) => (crossesRock(from, p, map.rocks, 25) ? Infinity : distance(from, p)));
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
      while (prev[idx] !== -1) idx = prev[idx];
      return points[idx];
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
