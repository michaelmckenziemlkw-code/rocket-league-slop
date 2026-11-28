import { finish, samples, wallDistance } from './course.js';
import { gridSpawn } from './network-state.js';

function crossesForward(from, to, gate) {
  const before = (from.x - gate.x) * gate.nz - (from.z - gate.z) * gate.nx;
  const after = (to.x - gate.x) * gate.nz - (to.z - gate.z) * gate.nx;
  if (before >= 0 || after < 0) return false;
  const fraction = -before / (after - before);
  const x = from.x + (to.x - from.x) * fraction - gate.x;
  const z = from.z + (to.z - from.z) * fraction - gate.z;
  return Math.abs(x * gate.nx + z * gate.nz) <= wallDistance + 1;
}

export class RaceResults {
  constructor(startsAt) {
    this.startsAt = startsAt;
    this.gates = Array.from({ length: 9 }, (_, i) => samples[(finish.index + Math.round(i * samples.length / 8)) % samples.length]);
    this.racers = new Map();
    this.entries = [];
  }

  add({ id, slot }, bot = false) {
    const spawn = gridSpawn(slot);
    this.racers.set(id, { bot, spawn, previous: spawn, nextGate: 0 });
  }

  remove(id) {
    this.racers.delete(id);
  }

  observe(id, x, z, revision, now) {
    const racer = this.racers.get(id);
    if (!racer || racer.nextGate === this.gates.length) return false;
    if (racer.revision !== undefined && racer.revision !== revision) {
      racer.previous = racer.spawn;
      racer.nextGate = 0;
    }
    racer.revision = revision;
    const position = { x, z };
    const crossed = now >= this.startsAt && crossesForward(racer.previous, position, this.gates[racer.nextGate]);
    racer.previous = position;
    if (!crossed) return false;
    racer.nextGate++;
    if (racer.nextGate < this.gates.length) return false;
    this.entries.push({ id, bot: racer.bot, elapsedMs: Math.round(now - this.startsAt) });
    return true;
  }
}
