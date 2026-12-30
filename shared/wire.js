import { VERSION, PROTOCOL, isLive } from './design.js';
const q = Math.round;
export function describe(g, code) {
  return {
    t: 'state',
    code,
    version: VERSION,
    v: PROTOCOL,
    rev: g.rev,
    phase: g.phase,
    seed: g.seed,
    lap: g.lap,
    series: g.series,
    tide: isLive(g.phase) ? g.map.tide : 0,
    stage: g.stage,
    zone: g.zone,
    host: g.host,
    skill: g.skill,
    daily: g.daily,
    quota: g.quota,
    score: g.score,
    total: g.total,
    lit: g.lit,
    results: g.results,
    rescued: g.rescued,
    paused: g.paused,
    remaining: g.remaining,
    roster: g.players.map(
      ({
        id,
        ran,
        family,
        name,
        paint,
        wake,
        online,
        saved,
        hits,
        finds,
        duets,
        best,
        saves,
        passes,
        weaves,
        blocks,
        relics,
        mods,
        vote,
        pick,
        choices,
      }) => ({
        id,
        ran,
        family,
        name,
        paint,
        wake,
        online,
        saved,
        hits,
        finds,
        duets,
        best,
        saves,
        passes,
        weaves,
        blocks,
        relics,
        mods,
        vote,
        pick,
        choices,
      }),
    ),
  };
}
export function frame(g, now) {
  const base = {
    t: 'f',
    r: g.rev,
    n: g.k,
    m: q(now),
    left: q(g.remaining * 100),
    fin: q(g.finish * 100),
    score: g.score,
    lit: g.lit,
    total: g.total,
    wall: q(g.wall),
  };
  if (!isLive(g.phase)) return base;
  return {
    ...base,
    used: g.usedRelics,
    calf: g.calf
      ? [
          q(g.calf.x * 10),
          q(g.calf.y * 10),
          q(g.calf.vx),
          q(g.calf.vy),
          g.calf.dir,
          g.calf.mode,
          g.calf.guide,
          g.calf.homeAt ? q((g.time - g.calf.homeAt) * 100) : 0,
        ]
      : undefined,
    ot: g.overtime ? 1 : undefined,
    ties: g.threads.length
      ? g.threads.map(({ a, b, until, blocked }) => [a.id, b.id, q((until - g.time) * 100), Number(blocked)])
      : undefined,
    a: g.shell ? [g.shell.open ? 1 : 0, q(Math.max(0, g.shell.until - g.time) * 100)] : null,
    w: g.warden?.mode
      ? [g.warden.mode, q(g.warden.x), q(g.warden.y), g.warden.dir, q(g.warden.timer * 100), g.warden.pace]
      : null,
    p: g.players.map((b) => [
      b.id,
      q(b.x * 10),
      q(b.y * 10),
      q(b.vx),
      q(b.vy),
      b.dir,
      q(b.tilt * 1000),
      q(b.boost * 100),
      q(b.dash * 1000),
      q(b.dx * 1000),
      q(b.dy * 1000),
      q(b.pulse * 100),
      b.count,
      b.hull,
      q(b.safe * 100),
      q(b.down * 100),
      b.escaped ? 1 : 0,
      b.applied ?? 0,
      b.saved,
      b.finds,
      q(Math.max(0, b.call) * 100),
      q(b.ember * 100),
    ]),
    s: g.stars
      .filter((b) => b.owner >= 0)
      .map((b) => [b.id, q(b.x), q(b.y), b.owner, b.order, (b.passed ? 1 : 0) | (b.woven ? 2 : 0)]),
    f: g.foes.map((b) => [
      b.id,
      q(b.x),
      q(b.y),
      q(b.vx),
      q(b.vy),
      b.mode,
      q(Math.max(-1, b.timer) * 100),
      q(b.stun * 100),
      q(b.dx * 100),
      q(b.dy * 100),
    ]),
    g: g.gifts.reduce((bits, b, i) => (b.taken ? bits | (1 << i) : bits), 0),
    e: g.events.slice(),
  };
}
export function unpack(msg, meta, map) {
  const data = {
    n: msg.n,
    stamp: msg.m,
    time: msg.n / 60,
    remaining: msg.left / 100,
    finish: msg.fin / 100,
    score: msg.score,
    lit: msg.lit,
    total: msg.total,
    wall: msg.wall,
  };
  if (!msg.p) return data;
  data.overtime = !!msg.ot;
  data.calf = msg.calf
    ? {
        x: msg.calf[0] / 10,
        y: msg.calf[1] / 10,
        vx: msg.calf[2],
        vy: msg.calf[3],
        dir: msg.calf[4],
        mode: msg.calf[5],
        guide: msg.calf[6],
        age: msg.calf[7] / 100,
      }
    : null;
  data.threads = (msg.ties || []).map(([a, b, time, blocked]) => ({
    a,
    b,
    time: time / 100,
    blocked: !!blocked,
  }));
  data.usedRelics = msg.used || 0;
  data.shell = msg.a
    ? { ...map.gifts.find((s) => s.kind === 1), open: !!msg.a[0], left: msg.a[1] / 100 }
    : null;
  data.warden = msg.w
    ? { mode: msg.w[0], x: msg.w[1], y: msg.w[2], dir: msg.w[3], timer: msg.w[4] / 100, pace: msg.w[5] }
    : null;
  data.players = msg.p.map((b) => ({
    ...meta.roster.find((p) => p.id === b[0]),
    id: b[0],
    x: b[1] / 10,
    y: b[2] / 10,
    vx: b[3],
    vy: b[4],
    dir: b[5],
    tilt: b[6] / 1000,
    boost: b[7] / 100,
    dash: b[8] / 1000,
    dx: b[9] / 1000,
    dy: b[10] / 1000,
    pulse: b[11] / 100,
    count: b[12],
    hull: b[13],
    safe: b[14] / 100,
    down: b[15] / 100,
    escaped: !!b[16],
    ack: b[17],
    saved: b[18],
    finds: b[19],
    call: b[20] / 100,
    ember: (b[21] || 0) / 100,
    tide: map.tide,
  }));
  data.stars = msg.s.map((b) => ({
    id: b[0],
    x: b[1],
    y: b[2],
    owner: b[3],
    order: b[4],
    passed: !!(b[5] & 1),
    woven: !!(b[5] & 2),
    rare: map.stars[b[0] - 1].rare,
  }));
  data.foes = msg.f.map((b) => ({
    id: b[0],
    kind: map.foes[b[0] - 1].kind,
    x: b[1],
    y: b[2],
    vx: b[3],
    vy: b[4],
    mode: b[5],
    timer: b[6] / 100,
    stun: b[7] / 100,
    dx: b[8] / 100,
    dy: b[9] / 100,
  }));
  data.gifts = map.gifts.filter((_, i) => !(msg.g & (1 << i)));
  return data;
}
