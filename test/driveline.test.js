import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar, tick, STEP, spec } from '../src/drive/gt3.js'
import { distribute } from '../src/drive/powertrain.js'
import { createClock } from '../src/drive/clock.js'
import { axis, pedal, steering } from '../src/drive/controls.js'

test('Axle split conserves torque and plate friction can only remove energy', () => {
  for (const front of [0, 0.35, 1])
    for (const torque of [-520, 0, 1750]) {
      const s = createCar()
      const speeds = [13, 17, 18, 14]
      s.wheels.forEach((w, i) => (w.omega = speeds[i]))
      distribute(s, torque, front)
      let power = 0
      for (let i = 0; i < 4; i += 2) {
        const [a, b] = s.wheels.slice(i)
        assert.ok(
          Math.abs(a.driveTorque + b.driveTorque - torque * (i === 0 ? front : 1 - front)) < 1e-9,
        )
        power += a.omega * a.driveTorque + b.omega * b.driveTorque
        const dw = ((a.driveTorque - b.driveTorque) * STEP) / a.inertia
        assert.ok((a.omega - b.omega + dw) * (a.omega - b.omega) >= 0)
      }
      assert.ok(power < (15 * front + 16 * (1 - front)) * torque)
    }
})
test('Gamepad trigger noise, progression and full travel', () => {
  for (const brake of [true, false]) {
    assert.equal(pedal(0.02, brake), 0)
    assert.equal(pedal(1, brake), 1)
    for (let i = 4; i < 100; i++) assert.ok(pedal(i / 100, brake) > pedal((i - 1) / 100, brake))
  }
  assert.ok(pedal(0.5, true) < pedal(0.5) && pedal(0.5) < 0.5)
  assert.ok(axis(0.08) > 0)
})
test('Fixed inputs at 30, 60, 120 and 165 Hz reproduce the same state and step count', () => {
  function run(fps) {
    const s = createCar(),
      clock = createClock()
    let rack = 0,
      step = 0
    for (let i = 0; i < fps * 6; i++) {
      const n = clock.advance(1 / fps)
      for (let j = 0; j < n; j++) {
        const t = step++ * STEP
        rack = steering(rack, 0, t < 3 ? 0 : t < 4 ? 0.55 : t < 5 ? -0.6 : 0, s.u)
        tick(s, { gas: t < 4 ? pedal(0.85) : 0, brake: t > 5 ? pedal(0.5, true) : 0, steer: rack })
      }
    }
    assert.equal(step, 6 / STEP)
    assert.ok(clock.fraction < 1e-8)
    return s
  }
  const reference = run(30)
  for (const fps of [60, 120, 165]) assert.deepEqual(run(fps), reference)
})
test('Correct rolling gearing, braking torque path and TC cut removal', () => {
  const s = createCar()
  for (let i = 0; i < 4 / STEP; i++) tick(s, { gas: 1 })
  assert.equal(s.gear, 2)
  assert.ok(
    Math.abs(s.rpm - ((s.u / spec.radii[1]) * spec.ratios[2] * spec.finalDrive * 30) / Math.PI) <
      800,
  )
  s.tc = 0.8
  tick(s, { tc: false })
  assert.equal(s.tc, 0)
  for (let i = 0; i < 100; i++) tick(s, {})
  assert.ok(s.axleTorque < 0 && s.clutchTorque < 0)
  assert.ok(Math.abs(s.axleTorque) > Math.abs(s.clutchTorque) * spec.ratios[2] * spec.finalDrive)
})

test('Fast outer stick travel allows a wet recovery without taking over steering', async () => {
  const { attempt } = await import('../scripts/reaction.mjs')
  const weak = attempt(false, 0.25, 0.55, 0.3)
  const progressive = attempt(false, 0.25, 1, 0.3)
  const direct = attempt(true, 0.25, 0.55, 0.15)
  assert.equal(weak.returnS, null)
  for (const a of [progressive, direct]) {
    assert.ok(a.triggerS > 0.3 && a.triggerS < 0.45)
    assert.ok(a.maxBetaDeg > 8 && a.maxBetaDeg < 17)
    assert.ok(a.returnS !== null && a.returnS > 1 && a.returnS < 2.6)
  }
  assert.ok(direct.minRackDeg < progressive.minRackDeg)
})
