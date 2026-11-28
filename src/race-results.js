export class RaceResults {
  constructor(startsAt) {
    this.startsAt = startsAt;
    this.racers = new Map();
    this.entries = [];
  }

  add(driver, bot = false) {
    this.racers.set(driver.id, { driver, bot });
  }

  remove(id) {
    this.racers.delete(id);
  }

  finish(id, lapMs, finishedAt) {
    const racer = this.racers.get(id);
    if (!racer || racer.finished) return false;
    racer.finished = true;
    this.entries.push({ id, name: racer.driver.name, bot: racer.bot, elapsedMs: Math.round(finishedAt - this.startsAt), lapMs });
    return true;
  }
}
