import { allowedTime, isLive, isEnd, MAX_PLAYERS, needed, SKILLS } from '../shared/design.js';
import { random, near, clamp, unit, dist2 } from '../shared/math.js';
import { STEP, steer, slide, createBody, lifeOf, SONAR, CALL, DOCK_RADIUS } from '../shared/motion.js';
import { makeMap, offers, deployLocation } from '../shared/world.js';
import { spin, stepThreads } from './threads.js';
import { makeCalf, callCalf, stepCalf } from './calf.js';
import { strike } from './relics.js';
import { pulse, unlink, follow, redeem } from '../shared/links.js';
import { moveFoes } from './foes.js';
import { initEncounters, stepWarden, counter } from './events.js';
import { handoff, resonate } from '../shared/cooperation.js';

const resetStats = () => ({
  saved: 0,
  ran: false,
  family: false,
  saves: 0,
  best: 0,
  duets: 0,
  finds: 0,
  hits: 0,
  passes: 0,
  weaves: 0,
  blocks: 0,
  relics: 0,
  mods: 0,
  pick: -1,
  vote: -1,
  choices: [],
});
const idle = () => ({ x: 0, y: 0, a: 0 });
function initStage(p, map, index) {
  const { x, y } = deployLocation(map, index),
    mods = p.mods;
  Object.assign(p, createBody(x, y), {
    mods,
    tide: map.tide,
    hull: lifeOf(p),
    safe: 3,
    echo: -6,
    heal: 0,
    call: 0,
    releaseAt: 0,
    recountAt: 0,
    warpUntil: 0,
    pinAt: -2,
    signAt: -3,
    escaped: false,
    pick: -1,
    vote: -1,
    choices: [],
    u: idle(),
  });
}
export class Game {
  players = [];
  threads = [];
  overtime = false;
  next = 0;
  host = 0;
  phase = 'lobby';
  seed = 0;
  skill = 1;
  lap = 1;
  series = 0;
  shell = null;
  rescued = false;
  calf = null;
  warden = null;
  daily = false;
  stage = 0;
  zone = 0;
  rev = 0;
  k = 0;
  dirty = true;
  events = [];
  stars = [];
  foes = [];
  gifts = [];
  score = 0;
  lit = 0;
  quota = 0;
  total = 0;
  time = 0;
  remaining = 0;
  finish = 0;
  wall = 0;
  paused = false;
  crewSize = 0;
  chain = 0;
  bonus = 0;
  lastBank = -10;
  results = [];

  get online() {
    return this.players.filter((p) => p.online);
  }
  add(name, paint) {
    if (this.players.length === MAX_PLAYERS) return null;
    const p = {
      id: ++this.next,
      name,
      paint,
      wake: 0,
      ...createBody(0, 0),
      ...resetStats(),
      online: true,
      u: idle(),
      hull: 3,
      safe: 0,
      ack: 0,
      down: 0,
    };
    this.players.push(p);
    if (!this.host) this.host = p.id;
    if (this.online.length > 1) this.paused = false;
    if (isLive(this.phase)) {
      initStage(p, this.map, this.players.length - 1);
      this.positionNearTeam(p);
      this.paused = false;
    }
    if (this.phase === 'camp') p.choices = offers(this.seed, p.id, this.stage, p.mods);
    this.dirty = true;
    return p;
  }
  disconnect(p, transient = false) {
    p.online = false;
    this.threads = this.threads.filter(({ a, b }) => a !== p && b !== p);
    p.recountAt = this.time + 16;
    p.u = idle();
    if (p.count && transient) p.releaseAt = this.time + 10;
    else if (p.count) unlink(this, p, true);
    if (this.host === p.id) this.host = this.online[0]?.id || 0;
    this.dirty = true;
  }
  returnPlayer(p) {
    p.releaseAt = p.recountAt = 0;
    p.online = true;
    if (!this.host) this.host = p.id;
    if (this.online.length > 1) this.paused = false;
    if (isLive(this.phase)) {
      p.safe = Math.max(p.safe, 1.6);
      if (this.online.length > 1) this.paused = false;
    }
    this.dirty = true;
  }
  remove(p) {
    this.disconnect(p);
    this.players = this.players.filter((q) => q !== p);
    if (this.phase === 'dive' && !this.finish) {
      this.crewSize = Math.max(1, Math.min(this.crewSize, this.players.length));
      this.quota = this.target();
    }
  }
  emit(type, at, a = 0, b = 0) {
    if (this.events.length < 80) this.events.push([type, at.id || 0, Math.round(at.x), Math.round(at.y), a, b]);
  }
  change(phase) {
    this.phase = phase;
    this.calf = null;
    this.overtime = false;
    this.threads = [];
    this.rev++;
    this.dirty = true;
    this.time = 0;
    this.k = 0;
    this.finish = 0;
    this.events = [];
    this.paused = false;
    for (const p of this.players) p.u = idle();
  }
  target() {
    return Math.min(
      this.stars.length,
      needed(this.stage, this.crewSize, this.skill) + Math.min(4, this.lap - 1),
    );
  }
  start(seed, skill = 1, daily = false, carry = false) {
    if (!this.online.length || (this.phase !== 'lobby' && !isEnd(this.phase))) return false;
    const extend = carry && !this.daily && this.phase === 'win';
    this.lap = extend ? this.lap + 1 : 1;
    this.series = extend ? this.series + this.score : 0;
    this.seed = seed >>> 0;
    this.rescued = false;
    this.skill = skill;
    this.daily = daily;
    this.score = 0;
    this.total = 0;
    this.bonus = 0;
    this.results = [];
    for (const p of this.players) Object.assign(p, resetStats());
    this.load(1, 0);
    return true;
  }
  lobby() {
    this.change('lobby');
    this.rescued = false;
    this.lap = 1;
    this.series = 0;
    this.shell = this.warden = null;
    this.stage = 0;
    this.zone = 0;
    this.score = 0;
    this.total = 0;
    this.lit = 0;
    this.quota = 0;
    this.remaining = 0;
    this.wall = 0;
    this.stars = [];
    this.gifts = [];
    this.foes = [];
    this.results = [];
    for (const p of this.players) Object.assign(p, resetStats(), createBody(0, 0), { escaped: false, hull: 3 });
  }
  load(stage, zone) {
    const rise = zone === 5;
    this.change(rise ? 'rise' : 'dive');
    this.stage = stage;
    this.zone = zone;
    this.crewSize = Math.max(1, this.online.length);
    const pressure = Math.max(0.56, 1 - (this.lap - 1) * 0.075);
    this.remaining = rise
      ? [51, 35, 29][this.skill]
      : Math.ceil(allowedTime(stage, this.skill, this.crewSize) * pressure);
    this.lit = 0;

    this.chain = 0;
    this.lastBank = -10;
    this.secured = false;
    this.map = makeMap(this.seed, stage, zone, this.lap);
    this.wall = rise ? this.map.height + 654 : 0;
    this.players.forEach((p, i) => initStage(p, this.map, i));
    const r = random(this.map.key ^ 0x912aac);
    this.stars = this.map.stars.map((s, i) => ({ ...s, id: i + 1, vx: 0, vy: 0, order: 0, owner: 0 }));
    this.foes = this.map.foes.map((m, i) => ({
      ...m,
      id: i + 1,
      home: m,
      vx: 0,
      vy: 0,
      phase: r(1, 14),
      dx: 1,
      dy: 0,
      mode: 0,
      timer: r(0.4, 2.1),
      stun: 0,
    }));
    this.gifts = this.map.gifts.map((b, i) => ({ ...b, id: i + 1, taken: false }));
    this.quota = rise ? this.crewSize : this.target();
    this.usedRelics = 0;
    initEncounters(this);
    this.calf = makeCalf(this.map);
  }
  hit(p, m) {
    const dir = unit(p.x - m.x, p.y - m.y);
    p.vx = dir.x * 475;
    p.vy = dir.y * 475;
    p.hits++;
    p.hull--;
    p.safe = 2.1;
    this.emit('hit', p);
    unlink(this, p, p.hull <= 0 || p.tide === 4);
    if (p.hull <= 0) {
      p.down = this.online.length > 1 ? 10 : 4;
      p.dash = 0;
      p.echo = -6;
      this.emit('down', p);
    }
  }
  positionNearTeam(p) {
    const team = this.players.filter((q) => q !== p && q.online && !q.escaped);
    if (!team.length) return;
    const distance = (pos) => Math.min(...team.map((q) => dist2(q, pos)));
    let places;
    if (this.phase === 'rise') {
      const ref = team.find((q) => !q.down) || team[0];
      places = [
        [-162, -26],
        [162, -26],
        [0, -142],
        [-161, -142],
        [161, -142],
        [0, 149],
      ].map(([x, y]) => {
        const pt = { x: ref.x + x, y: ref.y + y, vx: 0, vy: 0 };
        slide(pt, this.map);
        return pt;
      });
    } else {
      if (distance(p) >= 135 ** 2) return;
      places = Array.from({ length: MAX_PLAYERS }, (_, i) => deployLocation(this.map, i));
    }
    const best = places.sort((a, b) => distance(b) - distance(a))[0];
    p.x = best.x;
    p.y = best.y;
  }
  revive(p) {
    const loc = deployLocation(this.map, 0);
    p.hull = lifeOf(p);
    p.safe = 3.5;
    p.vx = p.vy = 0;
    p.x = loc.x;
    p.y = loc.y;
    if (this.phase === 'rise') {
      const q = this.online.find((o) => o !== p && !o.down && !o.escaped);
      if (q) {
        this.positionNearTeam(p);
      } else {
        p.y = clamp(this.wall - 615, 267, this.map.height - 200);
        slide(p, this.map);
      }
    } else {
      this.positionNearTeam(p);
      if (!this.finish) this.remaining = Math.max(0, this.remaining - 5);
    }
    this.emit('revive', p);
  }
  collect(p) {
    for (const g of this.gifts) {
      if (g.taken || g.kind === 1 || !near(p, g, 67)) continue;
      g.taken = true;
      if (g.kind === 0) {
        if (!this.finish && !this.overtime) this.remaining += 8;
        this.score += 40;
      }
      if (g.kind === 2) {
        p.boost = 0;
        p.safe = 2.2;
        this.score += 75;
      }
      this.emit('pickup', p, !g.kind && (this.finish || this.overtime) ? 3 : g.kind);
    }
    if (near(p, this.map.dock, DOCK_RADIUS)) {
      if (this.phase === 'rise') {
        p.escaped = true;
        this.lit++;
        this.score += 350;
        this.emit('gate', p);
        if (!this.finish) this.finish = 8;
      } else if (p.hull < lifeOf(p)) {
        p.heal += STEP;
        if (p.heal >= 1.15) {
          p.heal = 0;
          p.hull++;
          this.emit('heal', p);
        }
      }
    } else p.heal = 0;
  }
  deposit(p, remote = false) {
    const before = this.lit;
    if (remote) redeem(this, p);
    else follow(this, p);
    if (this.lit === before) return;
    this.total += this.lit - before;
    this.chain = this.time - this.lastBank < 5 ? Math.min(5, this.chain + 1) : 1;
    this.lastBank = this.time;
    if (this.chain > 1) {
      const bonus = 50 * (this.chain - 1);
      this.score += bonus;
      this.emit('combo', p, this.chain, bonus);
    }
  }
  pilot(p) {
    const u = p.u;
    if (u.a & CALL && p.call <= 0) {
      if (handoff(this, p)) p.call = 0.66;
      else {
        p.call = 1.42;
        this.emit('ping', p, p.down > 0 ? 1 : 0);
      }
    }
    p.call -= STEP;
    if (p.down > 0) {
      p.vx *= 0.89;
      p.vy *= 0.89;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      slide(p, this.map);
      p.down = Math.max(0, p.down - STEP);
      if (!p.down) this.revive(p);
    } else if (!p.escaped) {
      p.ran = true;
      p.safe = Math.max(0, p.safe - STEP);
      const old = p.dash;
      steer(p, u.aim || (!u.x && !u.y && u.tap) || u, this.map);
      if (p.dash > old) this.emit('boost', p);
      if (u.a & SONAR) {
        const hit = pulse(this, p);
        if (hit) {
          spin(this, p, hit.other);
          resonate(this, p, hit);
          counter(this, p, hit);
          callCalf(this, p, hit);
        }
      }
      strike(this, p);
      if (p.count) this.deposit(p);
      this.collect(p);
      if (this.phase === 'rise' && !p.escaped && p.y > this.wall && !p.safe) {
        this.hit(p, { x: p.x, y: p.y + 20 });
        p.vy = -950;
      }
    }
    p.applied = p.ack;
    u.a = 0;
    u.aim = u.tap = null;
  }
  complete() {
    const b = this.overtime ? 0 : Math.max(0, Math.ceil(this.remaining) * 3);
    this.score += b;
    this.results.push({
      zone: this.zone,
      saved: this.lit,
      goal: this.quota,
      time: Math.floor(this.time),
      bonus: b,
    });
    if (this.stage === 3) return this.load(3, 5);
    this.change('camp');
    this.remaining = 32;
    for (const p of this.players) {
      p.choices = offers(this.seed, p.id, this.stage, p.mods);
      p.pick = -1;
      p.vote = -1;
      p.count = 0;
    }
  }
  nextStage() {
    const votes = [0, 0];
    for (const p of this.players) {
      if (p.online && p.vote >= 0) votes[p.vote]++;
      const mod = p.choices.includes(p.pick) ? p.pick : p.choices[0];
      p.mods |= 1 << mod;
    }
    const route = votes[0] === votes[1] ? (this.seed >> this.stage) & 1 : Number(votes[1] > votes[0]);
    this.load(this.stage + 1, this.stage * 2 - 1 + route);
  }
  end(success) {
    if (success) this.score += 1000;
    this.score = Math.round(this.score * SKILLS[this.skill].factor);
    this.change(success ? 'win' : 'loss');
  }
  select(p, pick, vote) {
    if (this.phase !== 'camp' || !p.choices.includes(pick) || ![0, 1].includes(vote)) return;
    p.pick = pick;
    p.vote = vote;
    this.dirty = true;
  }
  step() {
    if (this.paused || !this.players.some((p) => p.online) || this.phase === 'lobby' || isEnd(this.phase))
      return;
    this.k++;
    this.time += STEP;
    this.remaining = Math.max(0, this.remaining - STEP);
    if (this.phase === 'camp') {
      if (this.players.every((p) => !p.online || p.pick >= 0)) this.remaining = Math.min(this.remaining, 2.4);
      if (this.remaining <= 0) this.nextStage();
      return;
    }
    const rise = this.phase === 'rise';
    if (rise) this.wall = Math.max(286, this.wall - STEP * [151, 218, 267][this.skill]);
    for (const s of this.stars) {
      if (s.owner === 0 && Math.abs(s.vx) + Math.abs(s.vy) > 0.2) {
        s.x += s.vx * STEP;
        s.y += s.vy * STEP;
        s.vx *= 0.933;
        s.vy *= 0.933;
        slide(s, this.map, 18, 0.4);
      }
    }
    for (const p of this.players) {
      if (p.online) this.pilot(p);
      else if (p.count && this.time >= p.releaseAt) unlink(this, p, true);
    }
    if (this.threads.length) stepThreads(this);
    moveFoes(this);
    stepWarden(this);
    stepCalf(this);
    if (!rise && !this.finish && this.crewSize > 1 && this.k % 30 === 0) {
      // Keep the seat and the score intact during a brief outage. After
      // 16 seconds the remaining crew no longer has to carry the full quota.
      const helping = this.players.reduce((n, p) => n + Number(p.online || p.recountAt > this.time), 0);
      if (helping < this.crewSize) {
        this.crewSize = Math.max(1, helping);
        this.quota = this.target();
        this.dirty = true;
      }
    }
    if (this.finish > 0) this.finish = Math.max(0, this.finish - STEP);
    if (rise) {
      if (
        this.lit &&
        (this.finish <= 0 || this.remaining <= 0 || this.players.every((p) => !p.online || p.escaped))
      )
        this.end(true);
      else if (!this.lit && this.remaining <= 0) this.end(false);
    } else if (this.lit >= this.quota) {
      if (!this.finish && !this.secured) {
        this.finish = this.overtime ? 1.65 : 10;
        this.secured = true;
        this.emit('gate', this.map.dock);
      }
      if (this.finish <= 0 || this.remaining <= 0 || this.lit === this.stars.length) this.complete();
    } else if (this.remaining <= 0) {
      const carrying = this.players.reduce((sum, p) => sum + (p.online && !p.down ? p.count : 0), 0);
      // One last trip only when the entire missing quota is already in tow.
      if (!this.overtime && this.lit + carrying >= this.quota) {
        this.overtime = true;
        this.remaining = 8;
        this.emit('lastLight', this.map.dock);
      } else this.end(false);
    }
  }
}
