import { samples, finish } from './course.js';
import { cars } from './catalog.js';

export const protocolVersion = 11,
  playerLimit = 12;
export function gridSpawn(slot) {
  const p = samples[(finish.index + samples.length - 4 - slot * 2) % samples.length];
  const d = (slot % 2 ? 1 : -1) * 2.1;
  return { ...p, x: p.x + p.nx * d, z: p.z + p.nz * d };
}
export const interpolate = (a, b, t, angle = false) =>
  a + t * (angle ? Math.atan2(Math.sin(b - a), Math.cos(b - a)) : b - a);
const fields = [
  'x',
  'z',
  'heading',
  'vx',
  'vz',
  'yaw',
  'bodyPitch',
  'bodyRoll',
  'airHeight',
  'airPitch',
  'airRoll',
  'steer',
  'speed',
  'braking',
  'jet',
];
const angles = new Set([2, 9, 10]);
export const pose = (v) => fields.map((k) => Math.round(Number(v[k] || 0) * 1000) / 1000);
export function validPose(a) {
  return (
    Array.isArray(a) &&
    a.length === fields.length &&
    a.every((x) => Number.isFinite(x) && Math.abs(x) < 10000) &&
    Math.hypot(a[3], a[4]) <= 160 &&
    Math.abs(a[8]) < 500
  );
}
export function unpack(p, index) {
  return Object.assign({ spec: cars[index] }, Object.fromEntries(fields.map((f, i) => [f, p[i]])));
}

// Interpolate on the sender's timeline. Project briefly, then hold during
// outages. Apply a decaying correction only to remote render transforms.
export class Timeline {
  frames = [];
  push(time, p) {
    if (time <= this.frames.at(-1)?.time) return;
    this.frames.push({ time, p });
    if (this.frames.length > 20) this.frames.shift();
  }
  sample(at, dt) {
    const q = this.frames;
    while (q.length > 1 && q[1].time <= at) q.shift();
    const [a, b] = q;
    if (!a) return null;
    const p = a.p.slice();
    if (b) {
      const t = Math.max(0, (at - a.time) / (b.time - a.time));
      const span = (b.time - a.time) / 1000;
      for (let i = 0; i < 13; i++) {
        p[i] = interpolate(p[i], b.p[i], t, angles.has(i));
        if (i < 2 && span < 0.2) {
          const slope = (b.p[i] - a.p[i]) / span;
          p[i] += span * t * (1 - t) * ((1 - t) * (a.p[i + 3] - slope) - t * (b.p[i + 3] - slope));
        }
      }
    } else {
      const lag = Math.min(0.14, Math.max(0, at - a.time) / 1000);
      for (let i = 0; i < 3; i++) p[i] += p[i + 3] * lag;
    }
    if (this.last && Math.hypot(p[0] - this.last[0], p[1] - this.last[1]) < 10) {
      for (let i = 0; i < 3; i++) {
        const predicted =
          this.last[i] + this.last[i + 3] * Math.min(0.06, dt) * (b || at - a.time < 140 ? 1 : 0);
        p[i] = interpolate(predicted, p[i], 1 - Math.exp(-22 * dt), i === 2);
      }
    }
    this.last = p;
    return p;
  }
}
