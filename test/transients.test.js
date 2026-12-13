import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approachTurn, transient } from '../scripts/transients.mjs'
import { createCar, tick, STEP } from '../src/drive/gt3.js'
import { axis, steering } from '../src/drive/controls.js'
import { balance } from '../src/drive/balance.js'

test('TC leaves lateral grip in a wet 80 km/h corner, disabling it allows power oversteer', () => {
  const entry = approachTurn(80, 0.72, 1)
  const assisted = transient(entry, { gas: 1 })
  const direct = transient(entry, { gas: 1, tc: false })
  assert.ok(assisted.peakBeta < 6 && assisted.peakTC > 0.1 && assisted.car.u > entry.car.u)
  assert.ok(direct.peakBeta > 20 && direct.peakTC === 0)
  assert.ok(direct.states.has('Занос'))
  assert.ok(!assisted.states.has('Занос'))
  assert.ok(transient(entry, { gas: 0.25, steer: 0.42 }).states.has('Снос'))
})
test('Matched entry speed: trail brake rotates the car, exceeding grip can still cause oversteer', () => {
  const entry = approachTurn(108, 0.9, 0)
  const lift = transient(entry, {})
  const braking = transient(entry, { brake: 0.3 })
  assert.ok(braking.peakBeta > lift.peakBeta && braking.peakBeta < 9)
  assert.ok(braking.peakYaw > lift.peakYaw && braking.peakYaw < 32)
  const limit = transient(approachTurn(108, 1, 0), { brake: 0.3 })
  assert.ok(limit.peakBeta > braking.peakBeta && limit.states.has('Занос'))
})
test('Locked front wheels slide along their velocity regardless of steering. ABS restores steering authority', () => {
  for (const wet of [0, 1]) {
    const car = createCar()
    for (let i = 0; i < 10 / STEP && car.u < 30; i++) tick(car, { gas: 1, wet })
    for (const abs of [false, true]) {
      const s = structuredClone(car)
      for (let i = 0; i < 260; i++) tick(s, { brake: 1, steer: i < 100 ? 0 : 0.6, wet, abs })
      if (abs) assert.ok(s.x > 0.45 && s.yaw > 0.1)
      else {
        assert.ok(s.wheels.slice(0, 2).every((w) => w.omega === 0))
        assert.ok(Math.abs(s.x) < 0.01 && Math.abs(s.yaw) < 0.002)
      }
    }
  }
})
test('Progressive steering keeps parking lock, is symmetric, and returns to centre', () => {
  assert.equal(Math.abs(axis(-0.07)), 0)
  assert.ok(axis(0.4) > 0 && axis(0.4) < axis(0.6))
  for (const speed of [0, 22, 44]) {
    for (const direct of [true, false]) {
      let left = 0,
        right = 0,
        key = 0
      for (let i = 0; i < 100; i++) {
        left = steering(left, 0, 1, speed, direct)
        right = steering(right, 0, -1, speed, direct)
        key = steering(key, 1, 0, speed, direct)
        assert.equal(left, -right)
      }
      assert.equal(key, left)
      if (speed === 0 || direct) assert.equal(key, 1)
      else assert.ok(key > 0.12 && key < 0.25)
      for (let i = 0; i < 40; i++) key = steering(key, 0, 0, speed, direct)
      assert.equal(key, 0)
    }
  }
})
test('Balance display ignores reversing and stationary tyre slip', () => {
  const s = createCar()
  for (const w of s.wheels) w.angle = w.front ? 0.01 : 0.3
  for (const u of [-15, 0, 2]) {
    s.u = u
    s.v = 1.4
    assert.equal(balance(s).state, '')
  }
})

test('An incipient braking slide responds to releasing the brake and a brief countersteer', () => {
  const { car, steer } = approachTurn(108, 1, 0)
  for (let i = 0; i < 168; i++) tick(car, { brake: 0.3, steer })
  assert.ok(Math.abs(balance(car).beta) > 5)
  const held = structuredClone(car)
  for (let i = 0; i < 240; i++) {
    tick(held, { brake: 0.3, steer })
    tick(car, { steer: i < 46 ? -0.045 : 0 })
  }
  assert.ok(Math.abs(balance(held).beta) > 12)
  assert.ok(Math.abs(balance(car).beta) < 1 && Math.abs(car.rate) < 0.05)
})
