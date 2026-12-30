// Paired, headless balance trials. Uses the real server step with simulated control input.
// Run "node scripts/sim.mjs 16 2 61/72,65/79,69/85" from the repository root.
import { pathToFileURL } from 'node:url';
import { Game } from '../server/game.js';
import { isEnd } from '../shared/design.js';
import { Pilot } from './pilot.mjs';

const profiles = {
  first: { pilot: 'first', style: 'guide' },
  friends: { pilot: 'regular', style: 'guide' },
  gather: { pilot: 'regular', style: 'gather' },
  trained: { pilot: 'trained', style: 'team' },
  mixed: { pilot: 'regular', style: 'guide', second: 'first' },
  slow: { pilot: 'first', style: 'guide', options: { phone: true, delay: 0.09, period: 1.23, dash: 0.035 } },
  hold: { pilot: 'regular', style: 'gather', options: { hold: true } },
};
function hash(i) {
  let t = (i + 0x9e3779b9) | 0;
  t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
  t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
  return (t ^ (t >>> 15)) >>> 0;
}
const round = (value) => Math.round(value * 100) / 100;
function sample(g, bots, s) {
  if (g.secured) return;
  s.observed++;
  const targets = [];
  for (const [i, p] of g.players.entries()) {
    if (p.count || p.down || p.escaped) continue;
    const id = bots[i].intentId;
    if (id && g.stars[id - 1]?.owner === 0) targets.push(id);
  }
  if (targets.length > 1) {
    s.parallel++;
    if (new Set(targets).size < targets.length) s.overlap++;
  }
}
function game({ id, skill, n, profile, clock }) {
  const cfg = profiles[profile];
  const seed = hash(id + 17544);
  const g = new Game();
  for (let i = 0; i < n; i++) g.add('P' + i, i);
  g.start(seed, skill);
  let bots,
    current,
    ticks = 0;
  const stages = [];
  function begin() {
    const stage = g.phase === 'rise' ? 4 : g.stage;
    // Explicit overrides keep a comparison reproducible after changing built-in timings.
    if (clock && (stage === 2 || stage === 3)) g.remaining = clock[stage - 2];
    current = {
      stage,
      zone: g.zone,
      quota: g.quota,
      initial: g.remaining,
      mods: g.players.map((p) => p.mods),
      event: {},
      gate: null,
      spare: null,
      own: g.players.map(() => 0),
      observed: 0,
      parallel: 0,
      overlap: 0,
    };
    stages.push(current);
    // Each seat and level gets a separate error stream despite earlier route times.
    bots = g.players.map((p, i) => {
      const level = i === 1 && cfg.second ? cfg.second : cfg.pilot;
      const rng = hash(seed ^ Math.imul(i + 1, 48917) ^ Math.imul(stage, 73859));
      const b = new Pilot(i, level, cfg.style, rng, { seat: id % 2, ...cfg.options });
      b.restart(g, p);
      return b;
    });
  }
  // Record observable events without retaining the network queue.
  g.emit = (type, at, value) => {
    const s = current;
    s.event[type] = (s.event[type] || 0) + 1;
    if (type === 'bank') s.own[at.id - 1] += value;
    if (type === 'gate' && s.gate === null) {
      s.gate = round(g.time);
      s.spare = round(g.remaining);
    }
    if (type === 'pickup' && value === 0) s.event.air = (s.event.air || 0) + 1;
    if (type === 'revive' && value) s.event.rescue = (s.event.rescue || 0) + 1;
  };
  begin();
  while (!isEnd(g.phase)) {
    if (g.phase === 'camp') {
      // Same offered upgrade index, party vote and map for all timing variants.
      const vote = ((id ^ (id >> 3)) >> (g.stage - 1)) & 1;
      for (const p of g.players) {
        const index = hash(id * 370911 + g.stage * 49347 + p.id * 77) % p.choices.length;
        g.select(p, p.choices[index], vote);
      }
      g.nextStage();
      begin();
      continue;
    }
    const phase = g.phase;
    if (g.k % 6 === 0 && phase === 'dive') sample(g, bots, current);
    for (const [i, p] of g.players.entries()) bots[i].drive(g, p);
    const step = g.k + 1;
    g.step();
    if (++ticks > 1200 * 60) throw Error('Trial exceeded 20 simulated minutes on map ' + seed);
    if (phase === g.phase) continue;
    current.time = round(step / 60);
    current.pass = g.phase !== 'loss';
    current.lit = phase === 'rise' || !current.pass ? g.lit : g.results.at(-1).saved;
    if (!current.pass) current.transit = g.players.reduce((sum, p) => sum + p.count, 0);
    if (g.phase === 'rise') begin();
  }
  return {
    id,
    seed,
    n,
    skill,
    profile,
    clock: clock?.join('/') ?? 'stock',
    stages,
    win: g.phase === 'win',
    time: round(ticks / 60),
    score: g.score,
    total: g.total,
    players: g.players.map((p) => ({
      saved: p.saved,
      passes: p.passes,
      hits: p.hits,
      duets: p.duets,
      weaves: p.weaves,
      escaped: p.escaped,
    })),
  };
}

function main(args) {
  const json = args.includes('--jsonl');
  const [
    count = '4',
    skill = '1',
    clocks = 'stock',
    seats = '1,2,3',
    names = 'first,friends,gather,trained',
    ...rest
  ] = args.filter((x) => x !== '--jsonl');
  const groups = seats.split(',').map(Number),
    list = names.split(',');
  const variants = clocks.split(',').map((c) => (c === 'stock' ? null : c.split('/').map(Number)));
  if (
    rest.length ||
    !Number.isSafeInteger(+count) ||
    +count < 1 ||
    !/^[012]$/.test(skill) ||
    groups.some((n) => ![1, 2, 3, 4].includes(n)) ||
    list.some((p) => !Object.hasOwn(profiles, p)) ||
    variants.some((c) => c && (c.length !== 2 || c.some((t) => !Number.isInteger(t) || t < 1 || t > 360)))
  )
    throw Error(
      'Usage: node scripts/sim.mjs [maps] [0|1|2] [stock|61/72,65/79,69/85] [1,2,3] [first,friends,gather,trained,mixed,slow,hold] [--jsonl]',
    );
  const rows = new Map();
  for (let id = 0; id < +count; id++)
    for (const n of groups)
      for (const profile of list)
        for (const clock of variants) {
          const r = game({ id, n, profile, skill: +skill, clock });
          if (json) {
            console.log(JSON.stringify(r));
            continue;
          }
          const key = [r.clock, n, profile].join(' ');
          if (!rows.has(key))
            rows.set(key, {
              maps: 0,
              won: 0,
              dive1: 0,
              dive2: 0,
              dive3: 0,
              overtime: 0,
              extendedPassed: 0,
              duets: 0,
              weaves: 0,
              overlap: 0,
              parallel: 0,
            });
          const v = rows.get(key);
          v.maps++;
          v.won += +r.win;
          for (const s of r.stages) {
            if (s.stage === 4) continue;
            v['dive' + s.stage] += +s.pass;
            v.overtime += s.event.lastLight || 0;
            if (s.pass && s.event.lastLight) v.extendedPassed++;
            v.duets += s.event.duet || 0;
            v.weaves += s.event.weave || 0;
            v.overlap += s.overlap;
            v.parallel += s.parallel;
          }
        }
  if (json) return;
  console.log(
    'clock players profile maps wins depth1 depth2 depth3 extensions converted duets weaves sameTarget%',
  );
  for (const [key, v] of rows)
    console.log(
      key,
      v.maps,
      v.won,
      v.dive1,
      v.dive2,
      v.dive3,
      v.overtime,
      v.extendedPassed,
      v.duets,
      v.weaves,
      v.parallel ? round((100 * v.overlap) / v.parallel) : '-',
    );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main(process.argv.slice(2));
export { game };
