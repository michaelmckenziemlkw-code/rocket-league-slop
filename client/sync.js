import { STEP, steer, DASH, SONAR, chargeOf } from '../shared/motion.js';
import { clamp, mix } from '../shared/math.js';
import { makeMap } from '../shared/world.js';
import { isLive } from '../shared/design.js';
import { unpack } from '../shared/wire.js';

function approach(a, b, s) {
  return mix(a, b, 1 - Math.exp(-s));
}
function run(p, u, map, seconds) {
  if (!seconds || p.down || p.escaped) return;
  let dt = seconds;
  let a = u.a;
  while (dt > 1e-6) {
    const f = Math.min(STEP, dt);
    steer(p, { x: u.x, y: u.y, a }, map, f);
    if (a & SONAR && p.pulse <= 0) p.pulse = chargeOf(p);
    a = 0;
    dt -= f;
  }
}
// Reconcile the local pilot in simulation space. A short render-only offset
// absorbs corrections, leaving the server in charge of all interactions.
export class Predictor {
  constructor(map) {
    this.map = map;
    this.recent = [];
    this.dx = 0;
    this.dy = 0;
    this.input = { x: 0, y: 0, a: 0 };
    this.present = null;
    this.last = null;
  }
  record(seq, u, time) {
    this.recent.push({ seq, ...u, time });
    if (this.recent.length > 60) this.recent.shift();
  }
  advance(now) {
    if (this.present && this.last != null && now > this.last) {
      run(this.present, this.input, this.map, Math.min(0.11, (now - this.last) * 0.001));
      this.input.a = 0;
    }
    this.last = now;
  }
  correct(s, now, latency, paused) {
    if (!s) return;
    this.advance(now);
    const old = this.present;
    const p = { ...s },
      r = this.recent;
    let time = now - (paused ? 0 : clamp(latency, 0, 320));
    let held = { x: 0, y: 0, a: 0 };
    while (r.length > 1 && r[1].seq <= s.ack) r.shift();
    if (r[0]?.seq <= s.ack) held = { ...r[0], a: 0 };
    for (const sample of r) {
      if (sample.seq <= s.ack) continue;
      const until = clamp(sample.time, time, now);
      run(p, held, this.map, (until - time) * 0.001);
      time = until;
      held = { ...sample };
    }
    run(p, held, this.map, (now - time) * 0.001);
    const x = old ? old.x + this.dx - p.x : 0,
      y = old ? old.y + this.dy - p.y : 0;
    if (old?.down > 0 !== p.down > 0 || old?.escaped !== p.escaped || Math.hypot(x, y) > 148 || paused) {
      this.dx = this.dy = 0;
    } else {
      this.dx = x;
      this.dy = y;
    }
    this.present = p;
  }
  sample(now, u, dt, paused) {
    if (!this.present) return;
    if (!paused) {
      this.advance(now);
      this.input = { ...u };
    } else {
      this.last = now;
      this.input = { x: 0, y: 0, a: 0 };
    }
    this.dx = approach(this.dx, 0, dt * 13);
    this.dy = approach(this.dy, 0, dt * 13);
    return { ...this.present, x: this.present.x + this.dx, y: this.present.y + this.dy };
  }
}
function interpolate(kind, old, newer, k, dt, forecast, local, offset) {
  const out = [];
  for (const a of old) {
    const b = newer?.find((p) => p.id === a.id);
    if (kind === 'players' && a.id === local?.id) {
      out.push(local);
      continue;
    }
    const item = { ...a };
    if (b) {
      const same = Math.hypot(a.x - b.x, a.y - b.y) < 240;
      if (same) {
        for (const axis of ['x', 'y']) {
          const v = 'v' + axis;
          let value = mix(a[axis], b[axis], k);
          if (v in a) {
            item[v] = mix(a[v], b[v], k);
            if (dt < 0.15) {
              const slope = (b[axis] - a[axis]) / dt;
              value += dt * k * (1 - k) * ((1 - k) * (a[v] - slope) - k * (b[v] - slope));
            }
          }
          item[axis] = value;
        }
        if (a.tilt !== undefined) item.tilt = mix(a.tilt, b.tilt, k);
      }
    } else if (a.vx !== undefined) {
      item.x += a.vx * forecast;
      item.y += a.vy * forecast;
    }
    if (kind === 'stars' && item.owner === local?.id) {
      item.x += offset.x;
      item.y += offset.y;
    }
    out.push(item);
  }
  return out;
}
export class Stream {
  frames = [];
  rtt = 0;
  delay = 82;
  skew = null;
  sampleAt = 0;
  arrival = 0;
  seq = 0;
  sent = -1e4;
  reset(meta, id) {
    this.id = id;
    this.frames = [];
    this.arrival = 0;
    this.sampleAt = 0;
    this.map = isLive(meta.phase) ? makeMap(meta.seed, meta.stage, meta.zone, meta.lap) : null;
    this.predictor = new Predictor(this.map);
    this.sent = -1e4;
    this.lastInput = null;
    this.latest = null;
  }
  clock(ms, remote, now) {
    this.rtt = this.rtt === 0 ? ms : mix(this.rtt, ms, 0.27);
    const target = remote - now + ms * 0.5;
    this.skew =
      this.skew === null || Math.abs(this.skew - target) > 440 ? target : mix(this.skew, target, 0.23);
  }
  push(msg, meta, now) {
    if (msg.r !== meta.rev) return;
    if (this.skew === null) this.skew = msg.m - now;
    const fresh = unpack(msg, meta, this.map);
    if (this.arrival) {
      const jitter = Math.abs(now - this.arrival - 50);
      const target = clamp(72 + jitter * 1.6, 72, 187);
      this.delay = mix(this.delay, target, target > this.delay ? 0.18 : 0.054);
    }
    this.arrival = now;
    this.latest = fresh;
    if (!fresh.players) return;
    const age = now + this.skew - msg.m;
    const self = fresh.players.find((p) => p.id === this.id);
    this.predictor.correct(self, now, this.rtt * 0.5 + Math.max(0, age), meta.paused);
    const q = this.frames;
    if (fresh.stamp === q.at(-1)?.stamp) q.pop();
    q.push(fresh);
    if (q.length > 18) q.shift();
  }
  sample(meta, u, dt, now, send) {
    const q = this.frames;
    if (!q.length || !this.map) return null;
    const age = now - this.arrival;
    const before = this.lastInput;
    if (
      age < 1000 &&
      !meta.paused &&
      (u.a ||
        now - this.sent >= 67 ||
        !before ||
        ((u.x !== before.x || u.y !== before.y) && now - this.sent >= 21))
    ) {
      const n = ++this.seq;
      if (send([meta.rev, n, u.x, u.y, u.a])) {
        this.predictor.record(n, u, now);
        this.sent = now;
        this.lastInput = u;
      }
    }
    const moving = age < 370 && !meta.paused;
    const me = this.predictor.sample(now, u, dt, !moving);
    const at = Math.max(this.sampleAt, now + this.skew - this.delay);
    this.sampleAt = at;
    while (q.length > 1 && q[1].stamp <= at) q.shift();
    const [a, b] = q;
    const span = b ? (b.stamp - a.stamp) / 1e3 : 0;
    const k = b ? clamp((at - a.stamp) / (span * 1e3), 0, 1) : 0;
    const forecast = !moving || b ? 0 : clamp((at - a.stamp) * 0.001, 0, 0.12);
    const base = a.players.find((p) => p.id === me?.id);
    const next = b?.players.find((p) => p.id === me?.id) || base;
    const offset =
      base && me ? { x: me.x - mix(base.x, next.x, k), y: me.y - mix(base.y, next.y, k) } : { x: 0, y: 0 };
    if (Math.hypot(offset.x, offset.y) > 190) offset.x = offset.y = 0;
    const sample = { ...this.latest, map: this.map, me };
    for (const name of ['players', 'stars', 'foes']) {
      sample[name] = interpolate(name, a[name], b?.[name], k, span, forecast, me, offset);
    }
    if (sample.warden?.mode === 2) {
      const w = sample.warden;
      sample.warden = {
        ...w,
        x: w.x + w.dir * w.pace * clamp((now + this.skew - this.latest.stamp) / 1000, 0, 0.2),
      };
    }
    if (me && !base) sample.players.push(me);
    // Don't show a ghost trail or missing cargo between two net snapshots.
    if (me && sample.stars.filter((s) => s.owner === me.id).length !== me.count) {
      sample.stars = this.latest.stars.map((s) =>
        s.owner === me.id ? { ...s, x: s.x + offset.x * 0.5, y: s.y + offset.y * 0.5 } : s,
      );
    }
    return sample;
  }
}
