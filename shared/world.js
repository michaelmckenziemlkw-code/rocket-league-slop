import { random, ellipse, near, shuffle } from './math.js';
import { needed, MAX_PLAYERS } from './design.js';

// Maps contain only deterministic geometry. No network data is needed for
// terrain or currents, and reconnects cannot change the arrangement.
export function makeMap(seed, stage = 1, zone = 0, lap = 1) {
  const key = (seed ^ Math.imul(zone + 1, 0x4585439) ^ Math.imul(stage, 0x764d07)) >>> 0;
  const r = random(key);
  const rise = zone === 5;
  const side = zone === 1 || zone === 3;
  const tide = lap < 2 || rise ? 0 : 1 + (((seed % 4) + stage - 1) % 4);
  const width = rise ? 1620 : 2570 + stage * 510 + (side ? 290 : 0);
  const height = rise ? 5820 : 1510 + stage * 470 + (stage > 1 && !side ? 310 : 0);
  const dock = { x: stage === 1 || rise ? width / 2 : Math.round(width * r(0.39, 0.61)), y: rise ? 238 : 334 };
  const rocks = [],
    flows = [],
    stars = [],
    foes = [],
    gifts = [];
  const map = {
    key,
    width,
    height,
    dock,
    rocks,
    flows,
    stars,
    foes,
    gifts,
    zone,
    stage,
    tide,
    lap,
    relics: [],
  };
  const clear = (q, extra) => !rocks.some((c) => ellipse(q, c, extra) < 1);
  function place(out, size, minY, space, minDock, tries = 500) {
    for (let i = 0; i < tries; i++) {
      const q = { x: Math.round(r(size + 70, width - 70 - size)), y: Math.round(r(minY, height - 80 - size)) };
      if (!clear(q, size) || near(q, dock, minDock) || out.some((c) => near(q, c, space))) continue;
      return q;
    }
    return null;
  }
  function rock(x, y, rx, ry) {
    rocks.push({
      x: Math.round(x),
      y: Math.round(y),
      rx: Math.round(rx),
      ry: Math.round(ry),
      variant: Math.floor(r(0, 8)),
    });
  }
  function flow(x, y, rx, ry, vx, vy) {
    flows.push({ x, y, rx, ry, vx, vy });
  }
  if (rise) {
    for (let i = 0; i < 10; i++) {
      const y = 730 + i * 480;
      const side = i % 2 ? 1 : -1;
      const x = width / 2 + side * r(190, 470);
      rock(x, y, r(200, 340), r(74, 158));
      const vx = width / 2 - side * r(110, 280);
      flow(vx, y, 185, 510, side * r(15, 48), -145);
      gifts.push({ x: vx, y: y + 60, kind: 2 });
      if (i % 2 !== 0) foes.push({ x: width / 2 + side * r(15, 65), y: y - 215, kind: 0 });
    }
    return map;
  }
  const front = stage === 1;
  // A clear line between the first light, all four spawn slots and the beacon.
  if (front) {
    stars.push({ x: dock.x + 32, y: dock.y + 334, rare: false });
    for (const side of [-1, 1]) stars.push({ x: dock.x + side * 365, y: dock.y + 427, rare: false });
  } else {
    const dir = r() < 0.5 ? -1 : 1;
    stars.push({ x: Math.round(dock.x + r(132, 350) * dir), y: dock.y + Math.round(r(470, 712)), rare: false });
    stars.push({ x: Math.round(dock.x - r(428, 721) * dir), y: dock.y + Math.round(r(235, 581)), rare: false });
  }
  for (let i = 0; i < 1200 && rocks.length < 6 + stage * 4; i++) {
    const rx = r(118, stage === 1 ? 258 : 325),
      ry = r(73, 154);
    const x = r(rx + 112, width - rx - 112),
      y = r(240 + ry, height - ry - 120);
    const c = { x, y, rx, ry };
    if (
      near(c, dock, 430 + rx) ||
      stars.some((q) => ellipse(q, c, 160) < 1) ||
      rocks.some((b) => ellipse(c, { ...b, rx: b.rx + rx, ry: b.ry + ry }, 192) < 1)
    )
      continue;
    if (stage === 1 && Math.abs(x - dock.x) < 210 + rx && y < 1240) continue;
    rock(x, y, rx, ry);
  }
  const goal = needed(stage, MAX_PLAYERS, 2);
  for (let i = stars.length; i < goal + 5; i++) {
    const q =
      place(stars, 104, 418, 277, front ? 635 : 710 + stage * 105) ??
      place(stars, 86, 305, 211, 597) ??
      place(stars, 74, 240, 158, 542);
    if (q)
      stars.push({
        ...q,
        rare:
          q.y > height * 0.51 &&
          (i % 4 === 0 || ((zone === 1 || tide === 2) && i % 2 === 0) || (tide === 2 && i % 3 === 0)),
      });
  }
  if (!stars.some((s) => s.rare)) stars.at(-1).rare = true;
  const jelly = zone === 1 ? 16 : 3 + stage * 3,
    hunters = (zone === 3 ? 8 : stage + 1) + (tide === 3 ? 5 : 0);
  for (let i = 0; i < jelly + hunters; i++) {
    const q = place(foes, 95, 540, 315, front ? 826 : 706);
    if (q) foes.push({ ...q, kind: i < jelly ? 0 : 1 });
  }
  const count = zone === 2 || zone === 4 ? 8 : stage + 1;
  for (let i = 0; i < count; i++) {
    const q = place(flows, 40, 630, 395, 620);
    if (!q) continue;
    const vertical = zone === 4 || r() > 0.52;
    const v = zone === 4 ? -185 : (i % 2 ? -1 : 1) * r(90, 145);
    flow(q.x, q.y, vertical ? 133 : 369, vertical ? 369 : 133, vertical ? 0 : v, vertical ? v : 0);
  }
  // Reserve one keepsake at depth, plus finite air supplies for detours.
  for (let i = 0; i < 160 && gifts.length < stage + 3; i++) {
    const q = place(gifts, 86, gifts.length ? 520 : height * 0.73, 385, 800);
    if (q && stars.every((s) => !near(q, s, 77))) gifts.push({ ...q, kind: gifts.length === 0 ? 1 : 0 });
  }
  if (zone > 0) {
    // Relics are placed last, so they never move a landmark, a star or a foe.
    // The mirrors must connect opposite ends and avoid the direct approach.
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const end = !(zone === 2 && !i);
      const x = end ? width * (0.5 + side * 0.272) : dock.x - 579;
      const y = end ? height * (zone === 2 ? 0.822 : i ? 0.729 : 0.564) : dock.y + 265;
      let pick,
        best = -Infinity;
      for (let j = 0; j < 320; j++) {
        const d = Math.min(1, 0.17 + j * 0.005);
        const q = {
          x: Math.round(x + r(-1, 1) * width * 0.36 * d),
          y: Math.round(y + r(-1, 1) * height * 0.33 * d),
        };
        if (
          q.x < 161 ||
          q.y < 291 ||
          q.x > width - 161 ||
          q.y > height - 160 ||
          near(q, dock, 483) ||
          !clear(q, 137) ||
          map.relics.some((a) => near(a, q, zone === 2 ? 1260 : 995))
        )
          continue;
        if (!end && (q.y > dock.y + 575 || Math.abs(q.x - dock.x) < 332)) continue;
        if (gifts.some((a) => near(a, q, 148))) continue;
        let space = 300;
        for (const s of stars) space = Math.min(space, Math.hypot(s.x - q.x, s.y - q.y));
        const score = Math.min(236, space) - Math.hypot(x - q.x, y - q.y) * 0.118;
        if (score > best) {
          best = score;
          pick = q;
        }
        if (score > 193) break;
      }
      if (pick) map.relics.push(pick);
    }
    // A one-sided mirror is never enterable.
    if (zone === 2 && map.relics.length !== 2) map.relics = [];
  }
  return map;
}

export function offers(seed, id, stage, mods) {
  const rng = random(seed ^ Math.imul(stage, 923) ^ Math.imul(id, 12364323));
  return shuffle(
    [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => !(mods & (1 << v))),
    rng,
  ).slice(0, 3);
}
export function deployLocation(map, slot) {
  const x = map.dock.x + [0, -179, 179, -157][slot % 4];
  const y =
    map.zone === 5 ? map.height - 264 + (slot % 4 === 3 ? 110 : 0) : map.dock.y + [158, 79, 79, 296][slot % 4];
  return { x, y };
}
