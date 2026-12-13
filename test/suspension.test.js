import { motion } from '../src/drive/motion.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar, tick, STEP, spec } from '../src/drive/gt3.js'
import { newTrial, stepTrial } from '../src/drive/trial.js'
import { roadHeight, obstacles } from '../src/drive/profiles.js'
import { stripGeometry } from '../src/drive/bumps.js'
import { strip } from '../scripts/vertical.mjs'

test('Loaded equilibrium is independent of road elevation and returns after a drop', () => {
  const s = createCar()
  for (const height of [0, 0.03, 0]) {
    for (let i = 0; i < 4 / STEP; i++) tick(s, {}, () => height)
    assert.ok(Math.abs(s.heave - height) < 1e-6)
    assert.ok(Math.abs(s.pitch) + Math.abs(s.roll) < 1e-6)
    for (const w of s.wheels) {
      assert.ok(Math.abs(w.hub - height) < 1e-6)
      assert.ok(Math.abs(w.load - w.staticLoad) < 0.01)
    }
  }
})

test('One corner moves before the chassis, with mirror symmetry and opposite roll', () => {
  const l = createCar(),
    r = createCar()
  for (let n = 0; n < 24; n++) {
    tick(l, {}, (x, z) => (x > 0 && z > 0 ? 0.025 : 0))
    tick(r, {}, (x, z) => (x < 0 && z > 0 ? 0.025 : 0))
    if (n === 0) {
      assert.ok(l.wheels[0].hub > 0)
      assert.equal(l.wheels[1].hub, 0)
      assert.equal(l.heave, 0)
    }
    assert.ok(Math.abs(l.roll + r.roll) + Math.abs(l.pitch - r.pitch) < 1e-10)
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(l.wheels[i].load - r.wheels[i ^ 1].load) < 1e-6)
  }
  assert.ok(l.roll > 0.001 && l.pitch > 0)
})

test('Road contact matches rendered humps, including the shoulders', () => {
  const g = stripGeometry(),
    { position, normal } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const h = roadHeight(position.getX(i), position.getZ(i))
    assert.ok(Math.abs(h + 0.002 - position.getY(i)) < 1e-6)
    assert.ok(normal.getY(i) > 0.9)
  }
  for (const b of obstacles) {
    assert.equal(roadHeight(b.x, b.z), b.height)
    assert.ok(roadHeight(b.x + b.width / 2, b.z) < 1e-12)
    assert.ok(roadHeight(b.x, b.z + b.length / 2) < 1e-12)
  }
  assert.equal(roadHeight(-0.8, -12), 0)
  assert.equal(roadHeight(0.8, 5), 0)
  g.dispose()
})

test('Front and rear meet the ramp one wheelbase apart, lose grip and regain contact', () => {
  const t = newTrial('bumps'),
    s = t.car
  const first = []
  const unloaded = new Set()
  let recovered = false
  for (let n = 0; n < 15 / STEP && s.z < 70; n++) {
    const z = s.z
    stepTrial(t, { gas: Math.max(0, Math.min(1, 0.13 + (60 / 3.6 - s.u) * 1.5)) })
    for (const [i, w] of s.wheels.entries()) {
      if (w.road > 0) first[i] ??= z
      if (w.load === 0) {
        assert.equal(Math.abs(w.fx) + Math.abs(w.fy) + w.usage, 0)
        unloaded.add(i)
      } else if (unloaded.has(i) && Math.abs(w.fx) > 20) recovered = true
    }
  }
  assert.ok(Math.abs(first[2] - first[0] - spec.wheelbase) < 0.08)
  assert.ok(unloaded.size > 0 && recovered)
  assert.ok(s.z >= 70 && s.wheels.every((w) => w.load > 0))
  assert.ok(!t.impact && t.result === null)
  const flat = newTrial('pad')
  flat.car.x = 0
  flat.car.z = -42 - flat.car.wheels[0].z
  stepTrial(flat, {})
  assert.ok(flat.car.wheels.every((w) => w.road === 0 && w.load === w.staticLoad))
})

test('Speed changes peak compression and time off the road without destabilising a straight pass', () => {
  const slow = strip(20),
    fast = strip(80)
  assert.equal(slow.trial.airTime, 0)
  assert.ok(fast.trial.airTime > 0.1 && fast.trial.airTime < 1)
  assert.ok(fast.trial.maxTravel > slow.trial.maxTravel * 1.5)
  assert.ok(fast.trial.peakLoad > slow.trial.peakLoad)
  for (const run of [slow, fast, strip(60, 1)]) {
    assert.ok(run.peakRoll > 0.1 && run.peakRoll < 4)
    assert.ok(run.trial.car.z >= 77 && Math.abs(run.trial.car.x) < 0.2)
    assert.ok(run.trial.car.wheels.every((w) => Math.abs(w.travel) < 0.004))
  }
})

test('Render snapshots interpolate body, hub, and wrapped wheel rotation without changing physics', () => {
  const s = createCar(),
    w = s.wheels[0]
  w.spin = 2 * Math.PI - 0.03
  const animator = motion(s)
  w.spin = 0.07
  w.hub = 0.05
  s.heave = 0.03
  s.z = 2
  const before = structuredClone(s)
  const v = animator.sample(0.5)
  assert.equal(v.heave, 0.015)
  assert.equal(v.wheels[0].hub, 0.025)
  assert.equal(v.z, 1)
  assert.ok(Math.abs(v.wheels[0].spin - 2 * Math.PI - 0.02) < 1e-8)
  animator.capture()
  w.spin = 2 * Math.PI - 0.03
  assert.ok(Math.abs(animator.sample(0.5).wheels[0].spin - 0.02) < 1e-8)
  w.spin = 0.07
  assert.deepEqual(s, before)
})
