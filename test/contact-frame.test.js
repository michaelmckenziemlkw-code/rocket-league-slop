import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar, tick, spec, STEP } from '../src/drive/gt3.js'
import {
  geometry,
  projectContact,
  settle,
  sprungMass,
  suspension,
} from '../src/drive/suspension.js'
import { patchVelocity } from '../src/drive/surface.js'

const weight = spec.mass * 9.81
const sum = (s, field) => s.wheels.reduce((f, w) => f + w[field], 0)
const close = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) < tol, `${x} expected ${y} ±${tol}`)
const momentum = (s) =>
  sprungMass(spec.mass) * s.heaveSpeed + s.wheels.reduce((p, w) => p + w.unsprung * w.hubSpeed, 0)

test('Rotated, banked climb: ride height, camber, wheel velocity, per-wheel grip and work', () => {
  const s = createCar()
  s.yaw = 0.63
  s.u = 33
  const c = Math.cos(s.yaw),
    d = Math.sin(s.yaw)
  const road = (x, z) => 172 + 0.16 * (x * d + z * c) + 0.07 * (x * c - z * d)
  road.grip = (x, z) => (x * c - z * d > 0 ? 0.62 : 1)
  const flat = createCar()
  settle(flat, null, spec)
  settle(s, road, spec)
  close(s.pitch, 0.16)
  close(s.roll, 0.07)
  for (const [i, w] of s.wheels.entries()) {
    close(w.surfaceGrip, w.side > 0 ? 0.62 : 1)
    close(w.forward, s.u * Math.hypot(1, 0.16))
    close(w.across, 0)
    close(w.camber, flat.wheels[i].camber)
    geometry(s, w, 0.27, spec)
    w.fx = -1000
    w.fy = 1900
    const before = w.hubSpeed
    projectContact(w, STEP)
    close(w.forceY * before + w.forceZ * s.u, w.fx * w.forward + w.fy * w.across, 1e-6)
    close(Math.hypot(w.forceX, w.forceY, w.forceZ), Math.hypot(w.fx, w.fy, w.load))
  }
})

test('Camber gain and toe change with bump, wheel load and positive caster', () => {
  const s = createCar()
  settle(s, null, spec)
  for (const w of s.wheels) {
    const base = w.camber
    w.travel = 0.025
    geometry(s, w, 0, spec)
    assert.ok(w.side * (w.camber - base) < 0)
    assert.ok(w.side * w.heading * (w.front ? 1 : -1) > 0)
    const compressed = w.camber
    w.load += 1000
    geometry(s, w, 0, spec)
    assert.ok(w.side * (w.camber - compressed) > 0)
    const loaded = w.camber
    geometry(s, w, 0.2, spec)
    if (w.front) assert.ok(w.camber > loaded)
    else close(w.camber, loaded)
  }
})

// Vertical test stand with prescribed horizontal motion and zero steering.
// Feed the exact tangential force required to hold position on a grade.
// Bypass driveline, tyre brush and steering compliance for these checks.
function stand(s, road, longitudinal = 0, lateral = 0, q = 0) {
  const before = momentum(s)
  suspension(s, q, spec, STEP, road)
  for (const w of s.wheels) {
    patchVelocity(s, w, 1, 0)
    w.fx = (longitudinal * w.staticLoad) / weight
    w.fy = (lateral * w.staticLoad) / weight
    projectContact(w, STEP)
  }
  s.ax = sum(s, 'forceZ') / spec.mass
  s.ay = sum(s, 'forceX') / spec.mass
  close((momentum(s) - before) / STEP, sum(s, 'forceY') - weight - q * spec.liftArea, 1e-6)
}

test('Load acts normally, with longitudinal and lateral transfer from tangent forces only', () => {
  for (const grade of [-0.16, 0.16])
    for (const bank of [false, true]) {
      const s = createCar()
      const road = (x, z) => grade * (bank ? x : z)
      settle(s, road, spec)
      const normal = weight / Math.hypot(1, grade)
      const tangent = grade * normal
      for (let i = 0; i < 5 / STEP; i++) stand(s, road, bank ? 0 : tangent, bank ? tangent : 0)
      close(sum(s, 'load'), normal, 0.001)
      close(s.ax, 0, 1e-6)
      close(s.ay, 0, 1e-6)
      const lever = bank ? 'x' : 'z'
      const moment = s.wheels.reduce((m, w) => m + w[lever] * (w.forceY - w.staticLoad), 0)
      close(moment, -spec.height * tangent, 0.001)
    }
})

test('A freely descending stand accelerates under gravity once, with no braking pitch', () => {
  const grade = -0.16
  const road = (_, z) => grade * z
  const s = createCar()
  settle(s, road, spec)
  for (let i = 0; i < 5 / STEP; i++) {
    stand(s, road)
    s.u += s.ax * STEP
    s.z += s.u * STEP
  }
  close(s.ax, (-9.81 * grade) / (1 + grade ** 2), 0.0001)
  close(sum(s, 'load'), weight / Math.hypot(1, grade), 0.1)
  close(s.pitch, grade, 0.0001)
})

test('Aero centre and static axle distribution can differ', () => {
  const s = createCar(),
    q = 0.5 * 1.225 * (200 / 3.6) ** 2
  for (let i = 0; i < 5 / STEP; i++) stand(s, null, 0, 0, q)
  const front = s.wheels[0].load + s.wheels[1].load
  close(front - spec.frontShare * weight, q * spec.liftArea * spec.aeroFront, 0.001)
})

test('At the vertex of a parabolic grade the load approaches m(g + u²/R)', () => {
  for (const radius of [250, -250]) {
    const s = createCar()
    s.u = 28
    s.z = -42
    const road = (_, z) => (z * z) / (2 * radius)
    settle(s, road, spec)
    for (let i = 0; i <= 1.5 / STEP; i++) {
      stand(s, road)
      s.z += s.u * STEP
    }
    const prediction = weight + (spec.mass * s.u ** 2) / radius
    close(sum(s, 'load'), prediction, 0.001 * weight)
  }
})

test('With ABS, the same 100 km/h approach takes longer to stop downhill', () => {
  function stop(slope) {
    const s = createCar()
    s.u = 100 / 3.6
    s.gear = 3
    const road = (_, z) => slope * z
    settle(s, road, spec)
    for (const w of s.wheels) w.omega = w.forward / w.radius
    s.rpm = (s.wheels[2].omega * spec.ratios[s.gear] * spec.finalDrive * 30) / Math.PI
    for (let i = 0; i < 7 / STEP && s.u > 0; i++) tick(s, { brake: 1 }, road)
    close(s.u, 0)
    return s.distance
  }
  const flat = stop(0)
  assert.ok(stop(-0.06) > flat + 0.5 && stop(0.06) < flat - 0.5)
})

test('A narrow rounded kerb lifts the near wheels first and preserves vertical impulse', () => {
  const s = createCar()
  const road = (x, z) =>
    x > 0 && Math.abs(z) < 0.55 ? 0.018 * (1 + Math.cos((Math.PI * z) / 0.55)) : 0
  s.u = 24
  s.z = -6
  settle(s, road, spec)
  for (const w of s.wheels) w.omega = w.forward / w.radius
  let lost = false,
    recovered = false,
    peak = 0
  for (let i = 0; i < 2 / STEP; i++) {
    const before = momentum(s)
    const down = 0.5 * 1.225 * s.u * s.u * spec.liftArea
    tick(s, {}, road)
    close((momentum(s) - before) / STEP, sum(s, 'forceY') - weight - down, 1e-6)
    const [left, right] = s.wheels
    if (left.road > 0) {
      close(right.road, 0)
      peak = Math.max(peak, left.load)
    }
    if (!left.load) {
      lost = true
      close(Math.hypot(left.fx, left.fy), 0)
    } else if (lost && left.load > 1000) recovered = true
  }
  assert.ok(lost && recovered && peak > 7000)
  assert.ok(s.wheels.every((w) => w.load > 0 && Math.abs(w.travel) < 0.01))
})

test('Static support respects brake torque, contact load and local grip', () => {
  for (const slope of [-0.16, 0.16]) {
    const road = (_, z) => slope * z
    for (const input of [{ brake: 1 }, { handbrake: true }]) {
      const s = createCar()
      s.brake = input.brake ?? 0
      settle(s, road, spec)
      for (let i = 0; i < 4 / STEP; i++) {
        tick(s, input, road)
        close(s.u, 0)
        close(s.v, 0)
        close(s.rate, 0)
        for (const w of s.wheels) {
          assert.ok(Math.abs(w.fx) <= w.brakeTorque / w.radius + 0.013 * w.load + 0.00001)
          assert.ok(w.usage <= 1 + 1e-8)
        }
      }
      close(sum(s, 'load'), weight / Math.hypot(1, slope), 0.01)
      close(sum(s, 'forceZ'), 0, 0.001)
      close(sum(s, 'forceY'), weight, 0.01)
      assert.ok(s.wheels[2].usage > 0)
      for (let i = 0; i < 1 / STEP; i++) tick(s, {}, road)
      assert.ok(s.u * Math.sign(slope) < -1)
    }
    const s = createCar()
    s.brake = 1
    road.grip = () => 0.025
    settle(s, road, spec)
    for (let i = 0; i < 1 / STEP; i++) tick(s, { brake: 1 }, road)
    assert.ok(s.u * Math.sign(slope) < -0.9)
  }
})

test('Unbraked tyres on a bank resist side slip only if the surface permits it', () => {
  const road = (x) => 0.1 * x
  const s = createCar()
  settle(s, road, spec)
  for (let i = 0; i < 3 / STEP; i++) tick(s, {}, road)
  close(s.v, 0)
  close(sum(s, 'forceX'), 0, 0.001)
  close(sum(s, 'load'), weight / Math.hypot(1, 0.1), 0.01)
  road.grip = () => 0.01
  for (let i = 0; i < 1 / STEP; i++) tick(s, {}, road)
  assert.ok(s.v < -0.7)
})
