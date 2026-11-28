import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as circuit from '../src/course.js';
import { gridSpawn } from '../src/network-state.js';
import { RaceResults } from '../src/race-results.js';

test('only a full forward lap qualifies, and players and bots keep their first finish order', () => {
  circuit.selectTrack('spa');
  try {
    const startsAt = 5000;
    const race = new RaceResults(startsAt);
    race.add({ id: 1, slot: 0 });
    race.add({ id: 2, slot: 1 });
    race.add({ id: 3, slot: 2 }, true);
    const observe = (id, { x, z }, now) => race.observe(id, x, z, now);
    const afterLine = circuit.samples[(circuit.finish.index + 2) % circuit.samples.length];
    const grid = gridSpawn(0);

    assert.equal(observe(1, afterLine, startsAt - 1), null);
    assert.equal(observe(1, grid, startsAt), null);
    for (let i = 0; i < 3; i++) {
      assert.equal(observe(1, afterLine, startsAt + 1 + i * 20), null);
      assert.equal(observe(1, grid, startsAt + 2 + i * 20), null);
    }
    assert.deepEqual(race.entries, []);

    for (const [position, [id, slot]] of [[2, 1], [3, 2], [1, 0], [2, 1], [4, 3]].entries()) {
      const spawn = gridSpawn(slot);
      for (let i = 0; i < circuit.samples.length + 10; i++) {
        const sample = circuit.samples[(spawn.index + i) % circuit.samples.length];
        observe(id, sample, startsAt + 100 + position * 100000 + i * 22);
      }
    }
    assert.deepEqual(race.entries.map(({ id, bot }) => [id, bot]), [[2, false], [3, true], [1, false]]);
    assert.ok(race.entries[0].elapsedMs < race.entries[1].elapsedMs);
    assert.ok(race.entries.every(({ elapsedMs, lapMs }) => lapMs === circuit.samples.length * 22 && elapsedMs > lapMs));
  } finally {
    circuit.selectTrack('blackridge');
  }
});
