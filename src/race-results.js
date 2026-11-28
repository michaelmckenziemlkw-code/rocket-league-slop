import { gridSpawn } from './network-state.js';
import { crossingFraction, lapGates } from './lap-timer.js';

export class RaceResults {
  constructor(startsAt) {
    this.startsAt = startsAt;
    this.gates = lapGates(8);
    this.gates.push(this.gates[0]);
    this.racers = new Map();
    this.entries = [];
  }

  add(driver, bot = false) {
    const spawn = gridSpawn(driver.slot);
    this.racers.set(driver.id, { driver, bot, spawn, previous: spawn, nextGate: 0 });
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
    const crossed = now >= this.startsAt && crossingFraction(racer.previous, position, this.gates[racer.nextGate]) !== null;
    racer.previous = position;
    if (!crossed) return false;
    racer.nextGate++;
    if (racer.nextGate < this.gates.length) return false;
    this.entries.push({ id, name: racer.driver.name, bot: racer.bot, elapsedMs: Math.round(now - this.startsAt) });
    return true;
  }
}
