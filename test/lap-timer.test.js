import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as circuit from '../src/course.js';
import { LapTimer } from '../src/lap-timer.js';

function timingFor(timer, from, to, at = 1000) {
  const { finish, samples } = circuit;
  const count = samples.length;
  const results = [];
  const direction = Math.sign(to - from);
  for (let offset = from; offset !== to; offset += direction) {
    const index = ((finish.index + offset) % count + count) % count;
    const { x, z } = samples[index];
    const lap = timer.observe(x, z, at + Math.abs(offset - from) * 25);
    if (lap !== null) results.push(lap);
  }
  return results;
}

test('measures consecutive forward laps from the timing line on both tracks', () => {
  try {
    for (const track of Object.keys(circuit.tracks)) {
      circuit.selectTrack(track);
      const count = circuit.samples.length;
      const lapMs = count * 25;
      assert.deepEqual(timingFor(new LapTimer(), -2, count * 2 + 2), [lapMs, lapMs]);
      assert.deepEqual(timingFor(new LapTimer(), 2, -count - 2), []);
    }
  } finally {
    circuit.selectTrack('blackridge');
  }
});

test('rejects a skipped segment and discards unfinished laps after a reset', () => {
  const timer = new LapTimer();
  const count = circuit.samples.length;
  const halfway = Math.floor(count / 2);
  assert.deepEqual(timingFor(timer, -2, halfway), []);
  assert.deepEqual(timingFor(timer, count - 4, count + 2, 1000 + (halfway + 2) * 25), []);
  timer.reset();
  assert.deepEqual(timingFor(timer, -2, count - 6), []);
  timer.reset();
  assert.deepEqual(timingFor(timer, count - 6, count + 2), []);
});
