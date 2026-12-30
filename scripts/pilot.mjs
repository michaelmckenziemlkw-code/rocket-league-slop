// Display-driven players. Observations are limited to the radar, HUD and current viewport.
// No scoring lookahead, no attack prediction, no future trajectories, seed or unseen grants.
import { waypoint, suggestLight } from '../shared/course.js';
import { receiver, inReach } from '../shared/cooperation.js';
import { clamp, dist2, near, random, crossesRock } from '../shared/math.js';
import { rangeOf, capacityOf, SONAR, DASH, CALL } from '../shared/motion.js';
const profiles = {
  first: {
    period: 0.445,
    lag: 0.178,
    read: 1.65,
    angle: 17,
    throttle: 0.82,
    idle: 0.115,
    mistake: 0.115,
    dash: 0.107,
    alarm: 0.22,
    gesture: 0.78,
    help: 0.46,
    pass: 0.32,
    relic: 0.25,
    avoid: 0.68,
  },
  regular: {
    period: 0.282,
    lag: 0.123,
    read: 1.0,
    angle: 11,
    throttle: 0.92,
    idle: 0.065,
    mistake: 0.059,
    dash: 0.166,
    alarm: 0.49,
    gesture: 0.9,
    help: 0.7,
    pass: 0.43,
    relic: 0.38,
    avoid: 0.83,
  },
  trained: {
    period: 0.186,
    lag: 0.081,
    read: 0.65,
    angle: 6,
    throttle: 0.98,
    idle: 0.027,
    mistake: 0.023,
    dash: 0.31,
    alarm: 0.72,
    gesture: 0.96,
    help: 0.85,
    pass: 0.62,
    relic: 0.5,
    avoid: 0.92,
  },
};
const dist = (a, b) => Math.sqrt(dist2(a, b));
const point = (p, a, r) => ({ x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) });
const aim = (p, target) => Math.atan2(target.y - p.y, target.x - p.x);
const DEG = Math.PI / 180;
function view(g, p, narrow) {
  // 1280x720 or portrait 390x844 at default zoom. Ignore transient shake.
  const w = narrow ? 390 : 1280,
    h = narrow ? 844 : 720;
  const z = Math.max(w / 2310, h / 1550, narrow ? Math.min(w / 648, h / 913) : Math.min(h / 811, w / 990));
  const wx = w / (2 * z),
    hy = h / (2 * z),
    mx = Math.min(155, wx * 0.23),
    my = narrow ? Math.min(hy * 0.44, 300) : 108;
  const cx = clamp(p.x + clamp(p.vx * 0.305, -134, 134), wx - mx, g.map.width - wx + mx);
  const cy = clamp(
    p.y + clamp(p.vy * 0.31, -125, 125) - (g.phase === 'rise' ? hy * 0.22 : 0),
    hy - my,
    g.map.height - hy + my,
  );
  return (t) => Math.abs(t.x - cx) < wx - 40 / z && t.y - cy > -hy + 81 / z && t.y - cy < hy - 70 / z;
}
// Pick a short clear heading around visible terrain, not a full map route to the star.
function sidestep(bot, g, p, t, angle, length) {
  const d = Math.min(length, 235);
  const free = (a) => !crossesRock(p, point(p, a, d), g.map.rocks, 22);
  if (free(angle) && !bot.escape) {
    bot.side = 0;
    return angle;
  }
  if (bot.escape && t < bot.escape) return bot.escapeAngle;
  bot.escape = 0;
  if (!bot.side) bot.side = bot.preferred;
  for (let i = 1; i <= 7; i++) {
    for (const sign of [bot.side, -bot.side]) {
      const direction = angle + (i + (sign === bot.side ? 0 : 1)) * 18 * DEG * sign;
      if (free(direction)) {
        bot.side = sign;
        return direction;
      }
    }
  }
  return angle + bot.side * Math.PI * 0.5;
}
export class Pilot {
  constructor(i, profile, style, rngSeed, options = {}) {
    this.i = i;
    this.profile = profile;
    this.style = style;
    this.options = options;
    this.bag = profiles[profile];
    this.random = random(rngSeed);
    this.narrow = options.phone || (i + (options.seat || 0)) % 2 === 1;
    this.preferred = i % 2 ? 1 : -1;
    this.plan = style === 'team';
    this.gather = style === 'gather' || style === 'team';
  }
  restart(g, p) {
    this.order = null;
    this.move = { x: 0, y: 0, a: 0, hold: false };
    this.guide = null;
    this.navAt = -1;
    this.cueId = 0;
    this.cueAt = -1;
    this.home = false;
    this.targetId = 0;
    this.goalType = '';
    this.intentId = 0;
    this.side = 0;
    this.escape = 0;

    this.relicAt = -10;

    this.check = { x: p.x, y: p.y, t: 0 };
    this.read = this.random(0.55, 1.45) * this.bag.read * (g.phase === 'rise' ? 0.82 : 1);
    this.next = Math.round(this.read * 60);
    this.lastWave = -10;
    this.waiting = false;
    this.holdWave = this.random() < 0.57;
  }
  drive(g, p) {
    if (g.k >= this.next) this.decide(g, p);
    if (this.order && this.order.at <= g.k) {
      this.move = this.order;
      this.order = null;
      p.u.x = this.move.x;
      p.u.y = this.move.y;
      p.u.a = this.move.a;
      if (p.u.a & SONAR) this.lastWave = g.time;
    }
    if (this.move.hold && !p.down && !p.escaped && p.pulse <= 0 && g.time - this.lastWave > 0.32) {
      this.lastWave = g.time;
      p.u.a |= SONAR;
    }
  }
  decide(g, p) {
    const b = this.bag,
      rand = this.random,
      opt = this.options;
    // Draw the same number of random errors each decision for policy comparisons.
    const dice = Array.from({ length: 22 }, () => rand());
    const step = Math.round(60 * b.period * (0.72 + 0.56 * dice[0]) * (opt.period ?? 1));
    this.next = g.k + Math.max(3, step);
    const lag = Math.min(
      this.next - g.k - 1,
      Math.round(60 * (b.lag * (0.73 + 0.54 * dice[1]) + (opt.delay || 0))),
    );
    const order = (this.order = { at: g.k + lag, x: 0, y: 0, a: 0, hold: false });
    const t = g.time;
    if (p.down || p.escaped) {
      this.goalType = '';
      this.intentId = 0;
      return;
    }
    const rise = g.phase === 'rise';
    if (t - this.check.t >= 1.8) {
      const moving = Math.hypot(p.u.x, p.u.y) > 0.48;
      if (moving && dist2(this.check, p) < 85 * 85 && !this.waiting) {
        this.escape = t + 0.56;
        this.side = -(this.side || this.preferred);
        this.escapeAngle = Math.atan2(p.u.y, p.u.x) + this.side * 1.35;
      }
      this.check = { x: p.x, y: p.y, t };
    }
    this.waiting = false;
    if (dice[2] < b.idle) {
      if (dice[3] < 0.42) {
        order.x = p.u.x;
        order.y = p.u.y;
      }
      return;
    }
    const visible = view(g, p, this.narrow);
    const capacity = capacityOf(p),
      range = rangeOf(p);
    let star,
      closest,
      best = Infinity,
      bestAny = Infinity,
      inRange = false;
    const friends = g.players.filter((q) => q.online && q !== p && !q.escaped);
    const fallen = friends.find((q) => q.down && near(p, q, 410));
    const wantsHelp = fallen && (this.goalType === 'ally' || dice[4] < b.help);
    if (!rise) {
      for (const s of g.stars) {
        if (s.owner !== 0) continue;
        const d = dist2(s, p);
        if (d < bestAny) {
          bestAny = d;
          closest = s;
        }
        // Chaining considers only nearby on-screen targets. Empty hands get the normal HUD cue.
        if (d <= range * range && inReach(s, p, g.map.rocks, range)) inRange = true;
        const greed = 483;
        if (p.count && (d > greed ** 2 || !visible(s))) continue;
        let cost = Math.sqrt(d);
        if (this.plan && friends.length) {
          // A radar user can see rough proximity and the heading of a teammate.
          for (const q of friends) {
            if (q.down || q.count) continue;
            const other = dist(q, s);
            if (other + 55 < cost || (Math.abs(other - cost) < 55 && q.id < p.id))
              cost += Math.max(0, 480 - (cost - other) * 0.25);
          }
          if (this.intentId === s.id) cost -= 60;
        }
        if (cost < best) {
          best = cost;
          star = s;
        }
      }
    }
    let flagged;
    if (!rise && !p.count && closest) {
      if (inRange) {
        star =
          g.stars
            .filter((s) => s.owner === 0 && inReach(s, p, g.map.rocks, range))
            .sort((a, b) => dist2(p, a) - dist2(p, b))[0] || closest;
      } else {
        const previous = g.stars.find((s) => s.id === this.cueId && s.owner === 0);
        if (t >= this.cueAt) {
          flagged = suggestLight(g, p);
          this.cueAt = t + 0.25;
          this.cueId = flagged?.id ?? 0;
        } else flagged = previous;
        if (flagged) star = flagged;
      }
    }
    const canChain =
      this.gather && p.count < capacity && p.count < g.quota - g.lit && p.hull > 1 && g.remaining > 8 && !!star;
    const carry = p.count > 0;
    let home = rise || (carry && !canChain);
    if (carry && g.stage === 1 && !p.saved) home = true;
    if (carry && p.count >= capacity) home = true;
    let target = home ? g.map.dock : star;
    let type = home ? 'dock' : 'star';
    if (wantsHelp) {
      target = fallen;
      type = 'ally';
    }
    if (!target) {
      target = g.map.dock;
      type = 'dock';
      home = true;
    }
    this.intentId = type === 'star' ? target.id : 0;
    this.goalType = type;
    const targetDistance = dist(p, target);
    // The marker is refreshed by the HUD at most once in 218ms for a fixed target.
    const marker =
      type === 'dock' ||
      type === 'ally' ||
      (type === 'star' && !carry && !inRange && (!visible(target) || crossesRock(p, target, g.map.rocks, 22)));
    let dest = target;
    if (marker) {
      if (t > this.navAt || this.targetId !== target.id || this.home !== home) {
        this.guide = waypoint(g.map, p, target);
        this.navAt = t + 0.218;
        this.targetId = target.id;
        this.home = home;
      }
      dest = this.guide || target;
    }
    let dir = aim(p, dest);
    const len = dist(p, dest);
    if (this.escape > t) dir = this.escapeAngle;
    else if (!marker && dice[5] < b.avoid) dir = sidestep(this, g, p, t, dir, len);
    if (dice[6] < b.mistake) dir += (dice[7] < 0.5 ? -1 : 1) * (0.68 + dice[8] * 0.8);
    dir += b.angle * (dice[9] + dice[10] - 1) * DEG;
    const wantsWave = (wantsHelp && targetDistance < range + 53) || (!rise && inRange && (!carry || canChain));
    // Stay briefly inside the illuminated ring while cooldown completes.
    if (wantsWave && dice[11] < b.gesture) {
      if (p.pulse <= 0.04) order.a |= SONAR;
      order.hold = this.holdWave;
      if ((!carry || canChain || wantsHelp) && targetDistance < range * 0.72) this.waiting = true;
    }
    if (opt.hold) order.hold = true;
    const threat = g.foes.find(
      (m) => !m.stun && (near(m, p, 153) || (m.kind && m.mode === 2 && near(m, p, 210))),
    );
    if (threat && dice[12] < b.alarm && p.pulse <= 0.03) order.a |= SONAR;
    const w = g.warden;
    const warning =
      w &&
      w.mode > 0 &&
      w.mode < 3 &&
      Math.abs(p.y - w.y) < 143 &&
      (w.mode === 1 || (p.x - w.x) * w.dir > -155);
    if (warning && dice[13] < b.alarm) {
      const d = dist(p, w);
      if (w.mode === 2 && d < range + 68 && p.pulse <= 0.04) order.a |= SONAR;
      else {
        this.waiting = false;
        dir = ((p.y > w.y ? 1 : -1) * Math.PI) / 2;
        if (p.boost <= 0.03) order.a |= DASH;
      }
    } else if (!rise && !wantsHelp && p.boost <= 0.03 && t > this.relicAt + 2.25 && dice[14] < b.relic) {
      const site = g.map.relics.find((s, i) => !(g.usedRelics & (1 << i)) && near(s, p, 253));
      if (
        site &&
        (g.zone !== 3 || g.players.some((q) => q.count)) &&
        (g.zone !== 2 || !this.plan || (carry ? site.y > 1000 : site.y < 1000))
      ) {
        this.waiting = false;
        dir = aim(p, site);
        order.a |= DASH;
        this.relicAt = t;
      }
    }
    if (!this.waiting && len > 352 && p.boost <= 0.05 && dice[15] < (opt.dash ?? b.dash) * (rise ? 1.26 : 1))
      order.a |= DASH;
    if (carry && friends.length && p.call <= 0.05) {
      const teammate = receiver(g, p);
      if (teammate && dice[16] < b.pass && (!this.plan || teammate.count || near(teammate, g.map.dock, 290)))
        order.a |= CALL;
    }
    if (this.waiting && !(order.a & DASH)) return;
    if (!this.narrow) dir = (Math.round(dir / (Math.PI / 4)) * Math.PI) / 4;
    const speed = this.narrow ? Math.min(1, b.throttle + (dice[17] - 0.5) * 0.16) : 1;
    order.x = Math.round(speed * Math.cos(dir) * 1000) / 1000;
    order.y = Math.round(speed * Math.sin(dir) * 1000) / 1000;
  }
}
