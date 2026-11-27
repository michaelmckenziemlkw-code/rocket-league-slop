import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctionOffset, displayPosition, nextCorrection, sampleOpponent } from './smoothing.js';

test('interpolation and bounded extrapolation use the latest available vector', () => {
  const a = { x: 100, y: 100, time: 0 };
  const b = { x: 106, y: 108, time: 50 };
  assert.deepEqual(sampleOpponent(a, b, 25, true).position, { x: 103, y: 104 });
  assert.deepEqual(sampleOpponent(a, b, 200, false).position, { x: 106, y: 108 });
  const predicted = sampleOpponent(a, b, 200, true);
  assert.deepEqual(predicted, { position: { x: 124, y: 132 }, forecastMs: 150 });
  assert.deepEqual(sampleOpponent(a, b, 2000, true), predicted);
  assert.equal(sampleOpponent(a, { ...b, time: 200 }, 900, true).forecastMs, 0);
  assert.ok(sampleOpponent(a, { ...b, x: 942 }, 200, true).position.x <= 943);
});

test('small corrections fade without changing physics; large ones snap', () => {
  const before = { x: 220, y: 200 };
  const corrected = { x: 230, y: 194 };
  const correction = nextCorrection(null, before, corrected, 50);
  assert.deepEqual(displayPosition(corrected, correction, 50), before);
  assert.deepEqual(displayPosition(corrected, correction, 110), { x: 225, y: 197 });
  assert.deepEqual(displayPosition(corrected, correction, 170), corrected);
  assert.deepEqual(corrected, { x: 230, y: 194 });
  assert.equal(nextCorrection(correction, before, { x: 320, y: 200 }, 60), null);
  assert.deepEqual(correctionOffset(null, 100), { x: 0, y: 0 });
});
