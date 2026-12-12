import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corner, slalom } from '../scripts/handling.mjs'

test('Steady turn stays near 80 km/h, loses curvature as grip drops, saturates with more lock', () => {
  const dry = corner(0, 0.12),
    damp = corner(0.5, 0.12),
    rain = corner(1, 0.12)
  for (const turn of [dry, damp, rain]) {
    assert.ok(Math.abs(turn.speed - 80) < 0.5)
    assert.ok(turn.front > turn.rear)
    assert.ok(Math.abs(turn.g * 9.81 - (turn.speed / 3.6) ** 2 / turn.radius) < 0.01)
  }
  assert.ok(dry.radius < damp.radius && damp.radius < rain.radius)
  const wetLock = corner(1, 0.22)
  assert.ok(wetLock.front > rain.front * 1.5 && wetLock.g < rain.g * 1.1)
})
test('All gates can be driven cleanly at 21 m/s, rain forces a slower line at 24 m/s', () => {
  for (const wet of [0, 0.5, 1]) {
    const t = slalom(wet, 21)
    assert.ok(t.finished && !t.impact)
    assert.equal(t.misses, 0)
  }
  assert.equal(slalom(0, 24).misses, 0)
  assert.ok(slalom(1, 24).misses > 0)
})
