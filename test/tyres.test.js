import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contact, cup, driveReserve, peakSlip, traction } from '../src/drive/tyres.js'
import { wheel, settle } from '../scripts/tyre-rig.mjs'
import { gripFactor, inflation, updateHeat } from '../src/drive/tyre-heat.js'

const dt = 1 / 240
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b} (±${tol})`)

test('Combined forces stay inside the ellipse, with smooth peak and sliding branches', () => {
  for (const wet of [0, 0.5, 1]) {
    const peak = peakSlip(wheel(), wet)
    const pure = settle(0, peak, {}, wet)
    near(pure.fx, pure.limitX, 0.15)
    assert.ok(pure.limitX < pure.limitY && pure.limitX > 0)
    for (const scale of [0.98, 1.02, 2, 4]) {
      const w = settle(0, peak * scale, {}, wet)
      assert.ok(w.fx < pure.fx)
      if (scale < 2) near(w.fx, pure.fx, pure.fx * 0.001)
      else assert.ok(w.fx < 0.98 * pure.fx)
    }
    const corner = settle(-2, 0, {}, wet)
    const combined = settle(-2, peak, {}, wet)
    assert.ok(combined.fx < pure.fx && combined.fy < corner.fy)
    assert.ok(driveReserve(corner, wet) < driveReserve(pure, wet))
    for (const kappa of [-1, -0.5, -peak, 0, peak, 0.5, 1]) {
      for (const across of [-3, 0, 6]) {
        const w = settle(across, kappa, {}, wet)
        assert.ok(Math.hypot(w.fx / w.limitX, w.fy / w.limitY) < 1.0001)
      }
    }
  }
})

test('Lateral stiffness, contact deformation, camber and trail have consistent signs', () => {
  const small = settle(-0.02)
  near(small.fy / small.angle, small.corneringStiffness, 10)
  const left = settle(0, 0, { camber: 0.04 })
  const right = settle(0, 0, { camber: -0.04 })
  near(left.fy, -right.fy, 1e-8)
  near(left.aligningMoment, -right.aligningMoment, 1e-8)
  assert.ok(left.fy > 0 && left.deflection > 0 && left.aligningMoment < 0)
  assert.ok(left.trail > 0 && left.trail < left.patchLength / 6)
  assert.ok(settle(-2).trail < left.trail)
  const beyond = settle(-10)
  assert.ok(beyond.trail === 0 && beyond.aligningMoment === 0 && beyond.fy > 0)
  const parked = wheel(0, { camber: 0.04 })
  contact(parked, 0, 0, 0, 0, 0, dt)
  assert.equal(parked.fy, 0)
})

test('Longitudinal and lateral slip relax in distance, and release when the tyre lifts', () => {
  const w = wheel()
  contact(w, 25, -2, 900, 0, 0, dt)
  assert.ok(w.slip > w.relaxedSlip && w.relaxedSlip > 0)
  const initialAngle = w.angle
  const target = Math.atan(2 / Math.hypot(25, 2.1))
  assert.ok(initialAngle > 0 && initialAngle < target)
  near(initialAngle / target, 1 - Math.exp((-Math.hypot(25, 2.1) * dt) / w.relaxationLength), 1e-12)
  const before = w.omega
  w.load = 0
  contact(w, 25, -2, 900, 0, 0, dt)
  near(w.omega, before + (900 * dt) / w.inertia, 1e-12)
  for (const key of ['angle', 'relaxedSlip', 'fx', 'fy', 'trail', 'deflection', 'slipPower']) {
    assert.equal(w[key], 0)
  }
  w.load = 3800
  contact(w, 25, 0, 0, 0, 0, dt)
  assert.equal(w.fy, 0)
  assert.ok(w.fx > 0)
})

test('Surface, compound and load change available traction consistently for tyre and TC', () => {
  const dry = wheel()
  const soil = wheel(25, { surfaceGrip: 0.45 })
  near(driveReserve(soil, 0), driveReserve(dry, 0) * 0.45, 1e-9)
  const w = settle(0, cup.slipPeak, { surfaceGrip: 0.45 })
  near(w.limitY, traction(3800, true, 0) * 0.45, 0.1)
  assert.ok(traction(7600, true, 0) < 2 * traction(3800, true, 0))
  const compound = { ...cup, slipPeak: 0.13, longitudinalRatio: 1.04 }
  const other = settle(0, compound.slipPeak, { compound })
  near(other.fx, other.limitX, 0.1)
  assert.ok(other.fx > other.limitY)
})

test('Sliding heats tread first, then carcass and air, and overheat reduces grip', () => {
  const locked = wheel()
  for (let n = 0; n < 8 / dt; n++) contact(locked, 25, 0, 0, 6000, 0, dt)
  assert.equal(locked.omega, 0)
  assert.ok(locked.surfaceTemp > cup.hot && locked.carcassTemp > 58)
  assert.ok(locked.pressureBar > locked.targetBar && locked.radialScale > 1)
  assert.ok(gripFactor(locked) < 0.95)
  assert.ok(gripFactor(wheel(25, { surfaceTemp: 20 })) < 0.95)
  const cooled = (speed, wet) => {
    const w = structuredClone(locked)
    w.load = 0
    for (let n = 0; n < 8 / dt; n++) contact(w, speed, 0, 0, 0, wet, dt)
    return w.surfaceTemp
  }
  assert.ok(cooled(30, 1) < cooled(30, 0) && cooled(30, 0) < cooled(0, 0))
})

test('Thermal conduction conserves energy between nodes and pressure uses absolute units', () => {
  const w = wheel(0, { surfaceTemp: 80, carcassTemp: 55 })
  updateHeat(w, 0, 0, 0, dt)
  const energy = 3100 * (w.surfaceTemp - 80) + 13700 * (w.carcassTemp - 55)
  const external = 10 * (23 - 80) + 20 * (34 - 80) + 3 * (23 - 55)
  near(energy, dt * external, 1e-9)
  near(inflation(w.coldBar, 20), w.coldBar, 1e-12)
  near(inflation(w.coldBar, 58), w.targetBar, 1e-12)
  const low = settle(-1, 0, { coldBar: w.coldBar * 0.7 })
  const high = settle(-1, 0, { coldBar: w.coldBar * 1.3 })
  assert.ok(low.patchLength > high.patchLength && low.corneringStiffness < high.corneringStiffness)
})
