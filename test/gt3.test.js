import { sprungMass } from '../src/drive/suspension.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar, tick, shift, spec, engineTorque, traction, STEP } from '../src/drive/gt3.js'
import { sprint, vmax } from '../scripts/benchmark.mjs'

const run = (s, input, seconds) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) tick(s, input)
}
function moving(speed = 25) {
  const s = createCar()
  for (let n = 0; n < 2400 && s.u < speed; n++) tick(s, { gas: 1 })
  assert.ok(s.u >= speed)
  return s
}

test('Engine and dry launch stay close to the Porsche 997 RS 4.0 reference', () => {
  assert.equal(engineTorque(5750), 460)
  assert.ok(Math.abs((engineTorque(8250) * 8250 * Math.PI) / 30000 - 368) < 1)
  assert.ok(Math.abs(sprint().sixty - 3.8) < 0.15)
  const { mph124, speed } = vmax()
  assert.ok(mph124 < 12 && mph124 > 11)
  assert.ok(Math.abs(speed - 193 * 1.609344) < 4)
})
test('Adhesion degrades in rain and under locked wheels', () => {
  const dry = sprint(),
    wet = sprint(1)
  assert.ok(dry.stopping > 31 && dry.stopping < 37)
  assert.ok(wet.stopping > dry.stopping * 1.25)
  assert.ok(wet.acceleration > dry.acceleration)
  assert.ok(sprint(0, false).stopping > dry.stopping + 3)
  assert.ok(traction(6000, true, 0) < 2 * traction(3000, true, 0))
})
test('A moderate trail brake loads the front without spinning the car', () => {
  const s = moving()
  run(s, { gas: 0.16, steer: 0.06 }, 1)
  const before = s.wheels[0].load + s.wheels[1].load
  run(s, { brake: 0.35, steer: 0.06 }, 0.27)
  assert.ok(s.wheels[0].load + s.wheels[1].load > before + 900)
  assert.ok(s.wheels[0].load < s.wheels[1].load)
  assert.ok(s.wheels[0].steer > s.wheels[1].steer && s.wheels[2].steer === 0)
  assert.ok(s.pitch < 0 && s.roll > 0)
  run(s, { brake: 0.35, steer: 0.06 }, 1.73)
  assert.ok(Math.abs(s.v) < 1.5 && s.rate > 0 && s.rate < 0.5)
})
test('Left and right turns mirror, straightening the rack recentres the car', () => {
  const a = moving(20),
    b = structuredClone(a)
  run(a, { steer: 0.07, gas: 0.16 }, 2)
  run(b, { steer: -0.07, gas: 0.16 }, 2)
  assert.ok(a.x > 6 && Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.rate + b.rate) < 1e-6)
  run(a, {}, 1)
  assert.ok(Math.abs(a.rate) < 0.02 && Math.abs(a.v) < 0.1)
})
test('Per-wheel friction and vertical momentum balance hold in a skid', () => {
  const momentum = (s) =>
    sprungMass(spec.mass) * s.heaveSpeed + s.wheels.reduce((p, w) => p + w.unsprung * w.hubSpeed, 0)
  const s = moving()
  for (let i = 0; i < 1300; i++) {
    const before = momentum(s)
    const total = spec.mass * 9.81 + 0.5 * 1.225 * s.u * s.u * spec.liftArea
    tick(s, {
      gas: i < 300 ? 1 : 0,
      brake: i >= 300 ? 1 : 0,
      steer: 0.48,
      tc: false,
      abs: false,
      wet: 0.5,
    })
    assert.ok(
      Math.abs(s.wheels.reduce((f, w) => f + w.load, 0) - total - (momentum(s) - before) / STEP) <
        1e-7,
    )
    for (const w of s.wheels) {
      assert.ok(w.load >= 0)
      assert.ok(Math.hypot(w.fx, w.fy) <= traction(w.load, w.front, 0.5) + 1)
    }
  }
})
test('Reverse is deliberate, braking never engages it, invalid downshifts are refused', () => {
  const s = moving(37)
  shift(s, -1)
  assert.ok(s.gear > 0)
  shift(s, 1)
  assert.ok(s.gear !== 1)
  run(s, { brake: 1 }, 6)
  assert.equal(s.u, 0)
  const z = s.z
  run(s, {}, 2)
  assert.equal(s.z, z)
  shift(s, -1)
  run(s, { gas: 0.45 }, 2)
  assert.ok(s.z < z - 1 && s.u < 0)
  run(s, { brake: 1 }, 4)
  assert.equal(s.u, 0)
})
