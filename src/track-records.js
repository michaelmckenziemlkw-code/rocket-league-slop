import { readFile, rename, writeFile } from 'node:fs/promises';
import { tracks } from './course.js';
import { normalizeNickname } from './nickname.js';

export class TrackRecords {
  constructor(file) {
    this.file = file;
    this.entries = {};
    this.writes = Promise.resolve();
  }

  async load() {
    try {
      const saved = JSON.parse(await readFile(this.file, 'utf8'));
      for (const track of Object.keys(tracks)) {
        const lap = saved?.[track];
        const name = normalizeNickname(lap?.name);
        if (name && Number.isSafeInteger(lap.elapsedMs) && lap.elapsedMs > 0) {
          this.entries[track] = { name, elapsedMs: lap.elapsedMs };
        }
      }
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Apex: could not load track records.', error);
    }
  }

  record(track, name, elapsedMs) {
    if (elapsedMs >= (this.entries[track]?.elapsedMs ?? Infinity)) return false;
    this.entries[track] = { name, elapsedMs };
    const snapshot = JSON.stringify(this.entries) + '\n';
    this.writes = this.writes.then(async () => {
      const temporary = `${this.file}.${process.pid}.tmp`;
      await writeFile(temporary, snapshot);
      await rename(temporary, this.file);
    }).catch(error => console.error('Apex: could not save track records.', error));
    return true;
  }
}
