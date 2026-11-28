import { readFile, rename, writeFile } from 'node:fs/promises';
import { tracks } from './course.js';
import { normalizeNickname } from './nickname.js';
import { validLapProfile } from './lap-profile.js';

const validLap = value => Number.isSafeInteger(value) && value > 0;

export class TrackRecords {
  constructor(file) {
    this.file = file;
    this.entries = {};
    this.personal = new Map();
    this.writes = Promise.resolve();
  }

  async load() {
    try {
      const saved = JSON.parse(await readFile(this.file, 'utf8'));
      for (const track of Object.keys(tracks)) {
        const lap = saved?.[track];
        const name = normalizeNickname(lap?.name);
        if (name && validLap(lap.elapsedMs)) {
          this.entries[track] = { name, elapsedMs: lap.elapsedMs };
        }
      }
      for (const [profile, laps] of Object.entries(saved?.personal ?? {})) {
        if (!validLapProfile(profile)) continue;
        const bests = Object.fromEntries(Object.keys(tracks).filter(track => validLap(laps?.[track])).map(track => [track, laps[track]]));
        if (Object.keys(bests).length) this.personal.set(profile, bests);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Apex: could not load track records.', error);
    }
  }

  forProfile(profile) {
    return this.personal.get(profile) ?? {};
  }

  record(track, name, elapsedMs, profile) {
    const bestOnServer = elapsedMs < (this.entries[track]?.elapsedMs ?? Infinity);
    const bests = this.forProfile(profile);
    const bestForPlayer = validLapProfile(profile) && elapsedMs < (bests[track] ?? Infinity);
    if (!bestOnServer && !bestForPlayer) return false;
    if (bestOnServer) this.entries[track] = { name, elapsedMs };
    if (bestForPlayer) this.personal.set(profile, { ...bests, [track]: elapsedMs });
    const snapshot = JSON.stringify({ ...this.entries, personal: Object.fromEntries(this.personal) }) + '\n';
    this.writes = this.writes.then(async () => {
      const temporary = `${this.file}.${process.pid}.tmp`;
      await writeFile(temporary, snapshot);
      await rename(temporary, this.file);
    }).catch(error => console.error('Apex: could not save track records.', error));
    return bestOnServer;
  }
}
