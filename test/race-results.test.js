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
    const afterLine = circuit.samples[(circuit.finish.index + 2) % circuit.samples.length];
    const grid = gridSpawn(0);

    assert.equal(race.observe(1, afterLine.x, afterLine.z, 1, startsAt - 1), false);
    assert.equal(race.observe(1, grid.x, grid.z, 1, startsAt), false);
    for (let i = 0; i < 3; i++) {
      assert.equal(race.observe(1, afterLine.x, afterLine.z, 1, startsAt + 1), false);
      assert.equal(race.observe(1, grid.x, grid.z, 1, startsAt + 2), false);
    }
    assert.deepEqual(race.entries, []);

    for (const [position, [id, slot]] of [[2, 1], [3, 2], [1, 0], [2, 1]].entries()) {
      const spawn = gridSpawn(slot);
      for (let i = 0; i < circuit.samples.length + 10; i++) {
        const sample = circuit.samples[(spawn.index + i) % circuit.samples.length];
        race.observe(id, sample.x, sample.z, 1, startsAt + 10 + position * 100000 + i * 22);
      }
    }
    assert.deepEqual(race.entries.map(({ id, bot }) => [id, bot]), [[2, false], [3, true], [1, false]]);
    assert.ok(race.entries[0].elapsedMs < race.entries[1].elapsedMs);
  } finally {
    circuit.selectTrack('blackridge');
  }
});
