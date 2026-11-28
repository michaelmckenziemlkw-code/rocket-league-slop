import { finish, samples, wallDistance } from './course.js';

export function lapGates(sectors) {
  return Array.from({ length: sectors }, (_, i) => samples[(finish.index + Math.round(i * samples.length / sectors)) % samples.length]);
}

export function crossingFraction(from, to, gate) {
  const before = (from.x - gate.x) * gate.nz - (from.z - gate.z) * gate.nx;
  const after = (to.x - gate.x) * gate.nz - (to.z - gate.z) * gate.nx;
  if (before >= 0 || after < 0) return null;
  const fraction = -before / (after - before);
  const x = from.x + (to.x - from.x) * fraction - gate.x;
  const z = from.z + (to.z - from.z) * fraction - gate.z;
  return Math.abs(x * gate.nx + z * gate.nz) <= wallDistance + 1 ? fraction : null;
}

export class LapTimer {
  constructor(gates = lapGates(16)) {
    this.gates = gates;
    this.reset();
  }

  reset() {
    this.nextGate = 0;
    this.startedAt = null;
    this.previous = null;
  }

  observe(x, z, now) {
    const position = { x, z, now };
    const from = this.previous;
    this.previous = position;
    if (!from) return null;
    const gap = now - from.now;
    // Discard teleports while allowing several ordinary updates to arrive together.
    if (Math.hypot(x - from.x, z - from.z) > Math.max(18, gap * .14)) {
      this.nextGate = 0;
      this.startedAt = null;
      return null;
    }

    const line = crossingFraction(from, position, this.gates[0]);
    if (line !== null) {
      const crossedAt = from.now + gap * line;
      const lapMs = this.nextGate === 0 && this.startedAt !== null ? Math.round(crossedAt - this.startedAt) : null;
      this.startedAt = crossedAt;
      this.nextGate = 1;
      return lapMs;
    }
    if (this.nextGate && crossingFraction(from, position, this.gates[this.nextGate]) !== null) {
      this.nextGate = (this.nextGate + 1) % this.gates.length;
    }
    return null;
  }
}
