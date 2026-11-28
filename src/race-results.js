import { LapTimer } from './lap-timer.js';

export class RaceResults {
  constructor(startsAt) {
    this.startsAt = startsAt;
    this.racers = new Map();
    this.entries = [];
  }

  add(driver, bot = false) {
    this.racers.set(driver.id, { driver, bot, timer: new LapTimer() });
  }

  remove(id) {
    this.racers.delete(id);
  }

  resetLap(id) {
    this.racers.get(id)?.timer?.reset();
  }

  observe(id, x, z, now) {
    const racer = this.racers.get(id);
    if (!racer?.timer || now < this.startsAt) return null;
    const lapMs = racer.timer.observe(x, z, now);
    if (!(lapMs > 0)) return null;
    const result = { id, name: racer.driver.name, bot: racer.bot,
      elapsedMs: Math.round(racer.timer.startedAt - this.startsAt), lapMs };
    racer.timer = null;
    this.entries.push(result);
    return result;
  }
}
