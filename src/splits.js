import { lapGates, crossingFraction } from './lap-timer.js';
import { frameSize } from './ghost-lap.js';
// Use identical timing planes for the current car and the recorded ghost.
// Looking up progress by Euclidean distance would jump across hairpins.
export class Splits {
  constructor(record) {
    this.gates = lapGates(48).slice(1);
    this.next = 0;
    this.reference = [];
    if (!record) return;
    const a = record.frames;
    let last;
    for (let i = 0; i < a.length && this.reference.length < this.gates.length; i += frameSize) {
      const p = { x: a[i + 1], z: a[i + 2], ms: a[i] };
      if (last) {
        const t = crossingFraction(last, p, this.gates[this.reference.length]);
        if (t !== null) this.reference.push(last.ms + (p.ms - last.ms) * t);
      }
      last = p;
    }
  }
  observe(v, ms) {
    if (ms === null) {
      this.previous = null;
      this.next = 0;
      this.delta = null;
      return;
    }
    if (this.previous && this.next < this.gates.length) {
      const t = crossingFraction(this.previous, v, this.gates[this.next]);
      if (t !== null) {
        const at = this.previous.ms + t * (ms - this.previous.ms);
        const ghost = this.reference[this.next++];
        if (ghost != null) this.delta = at - ghost;
      }
    }
    this.previous = { x: v.x, z: v.z, ms };
  }
}
