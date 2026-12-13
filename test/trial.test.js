import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newTrial, stepTrial, gates, finish, halfGate } from '../src/drive/trial.js'
import { STEP } from '../src/drive/gt3.js'

function sprint(wet, delay) {
  const t = newTrial()
  for (let n = 0; n < 240; n++) stepTrial(t, { brake: 1, wet })
  assert.equal(t.time, 0)
  for (let n = 0; n < 20 / STEP && t.result === null; n++) {
    const brake = t.acceleration !== null && t.time >= t.acceleration + delay
    stepTrial(t, { gas: brake ? 0 : 1, brake: brake ? 1 : 0, wet })
  }
  assert.ok(t.result > 0 && !t.impact)
  return t
}
test('100–0 distance excludes the overshoot, result remains frozen', () => {
  const t = sprint(0, 0),
    late = sprint(0, 0.35),
    rain = sprint(1, 0)
  assert.ok(t.acceleration > 3.9 && t.acceleration < 4.2)
  assert.ok(t.result > 30 && t.result < 34 && rain.result > t.result * 1.3)
  assert.ok(late.brakingAt > t.brakingAt + 7 && Math.abs(late.result - t.result) < 1)
  const before = structuredClone(t)
  stepTrial(t, { gas: 1 })
  assert.deepEqual(t, before)
})
test('Straight-line shortcut misses every gate, finish locks time with penalties', () => {
  const t = newTrial('slalom')
  while (t.time < 20 && t.result === null) stepTrial(t, { gas: 1 })
  assert.ok(t.car.z >= finish)
  assert.equal(t.gate, gates.length)
  assert.equal(t.misses, gates.length)
  assert.equal(t.result, t.time + 2 * gates.length)
  const finishTime = t.time
  while (!t.impact && t.car.z < 170) stepTrial(t, { gas: 1 })
  assert.equal(t.time, finishTime)
  assert.ok(t.impact)
})
test('Each gate counts once and allows for car width', () => {
  const t = newTrial('slalom')
  for (const [i, g] of gates.entries()) {
    Object.assign(t.car, { x: g.x + (i % 2 ? halfGate - 0.8 : 0), z: g.z - 0.001, u: 12 })
    stepTrial(t, { gas: 1 })
    assert.equal(t.gate, i + 1)
    t.car.z = g.z - 0.001
    stepTrial(t, { gas: 1 })
    assert.equal(t.gate, i + 1)
  }
  assert.equal(t.misses, 4)
})
test('Side impact on a rotated car invalidates the run and holds the pose', () => {
  const t = newTrial()
  Object.assign(t.car, { x: 6.8, yaw: Math.PI / 2 })
  stepTrial(t, { gas: 1 })
  assert.ok(t.impact)
  const before = structuredClone(t)
  stepTrial(t, { gas: 1 })
  assert.deepEqual(t, before)
  assert.equal(t.result, null)
})
test('Free pad has clearance for a 75 m circle, a circular wall and no timed result', () => {
  const t = newTrial('pad')
  assert.equal(t.car.x, -50)
  for (let i = 0; i < 360; i++) {
    const yaw = (i * Math.PI) / 180
    Object.assign(t.car, { x: -75 * Math.cos(yaw), z: 75 * Math.sin(yaw), yaw })
    stepTrial(t, {})
    assert.equal(t.impact, false)
  }
  Object.assign(t.car, { x: 0, z: 95.6, yaw: 0 })
  stepTrial(t, { gas: 1 })
  assert.ok(t.impact)
  assert.equal(t.time, 0)
  assert.equal(t.result, null)
})
