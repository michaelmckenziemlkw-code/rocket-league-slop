import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar, differentialTorque, tick, STEP } from '../src/drive/gt3.js'
import { approachTurn } from '../scripts/transients.mjs'
import { catchSlide, circle, recovery, sweep, trace } from '../scripts/cornering.mjs'
import { balance } from '../src/drive/balance.js'

test('First locked step opposes patch motion even with stale rolling slip', () => {
  const car = createCar()
  car.u = 24
  car.v = 5
  car.brake = 1
  car.steer = 0.2
  tick(car, { steer: 0.35, brake: 1, abs: false, handbrake: true })
  for (const w of car.wheels) {
    assert.equal(w.omega, 0)
    const c = Math.cos(w.steer),
      d = Math.sin(w.steer)
    const lateral = w.fy * c + w.fx * d,
      forward = w.fx * c - w.fy * d
    assert.ok(forward < 0 && Math.abs(lateral / forward - 5 / 24) < 0.0001)
  }
})

test('50 m pad needs increasing extra lock per g and more lock in the rain', () => {
  const [low, mid, high] = [40, 60, 80].map((kmh) => circle(0, kmh))
  const slope = (a, b) => (b.rackDeg - a.rackDeg) / (b.g - a.g)
  assert.ok(slope(low, mid) > 0 && slope(mid, high) > slope(low, mid))
  assert.ok(circle(1, 60).rackDeg > mid.rackDeg)
})

test('Increasing lock beyond saturation widens the line, unwinding restores curvature', () => {
  for (const wet of [0, 0.5, 1]) {
    const left = sweep(wet),
      right = sweep(wet, -1)
    const peak = left.slice(0, 9).reduce((a, b) => (a.g > b.g ? a : b))
    const excess = left[8]
    assert.ok(peak.rackDeg < excess.rackDeg && excess.radius > peak.radius + 2)
    assert.equal(excess.state, 'Снос')
    assert.ok(left[9].g > excess.g && Math.abs(left[10].g - left[1].g) < 0.003)
    for (const [i, row] of left.entries()) {
      assert.ok(Math.abs(row.radius + right[i].radius) < 0.01)
      assert.equal(row.state, right[i].state)
    }
  }
})

test('Lateral load split keeps the inside rear working under moderate trail braking', () => {
  const entry = approachTurn(108, 0.9, 0)
  const rows = trace(entry, { brake: 0.3 })
  assert.equal(rows.length, 1.5 / STEP + 1)
  const [start] = rows
  const df = start.FRFz - start.FLFz,
    dr = start.RRFz - start.RLFz
  assert.ok(Math.abs(df / (df + dr) - 0.49) < 0.005)
  const dip = rows[Math.round(0.2 / STEP)]
  assert.ok(dip.RLFz < start.RLFz && dip.RLFy + dip.RRFy < start.RLFy + start.RRFy)
  assert.ok(dip.RLFx < 0 && dip.axleNm < 0 && dip.diffNm < 0)
  assert.ok(rows.some((row) => row.abs) && rows.every((row) => !row.tc))
  assert.ok(rows.every((row) => Math.abs(row.beta) < 6.5 && row.state !== 'Занос'))
  assert.ok(Math.abs(rows.at(-1).beta) < Math.abs(rows[Math.round(1.2 / STEP)].beta))
})

test('Braking near the limit: release helps even with the rack held, both directions', () => {
  for (const direction of [1, -1]) {
    const entry = approachTurn(108, 1, 0, direction)
    const run = (mode) => recovery(entry, { brake: 0.3 }, 0.7, mode)
    const held = run('hold'),
      released = run('release'),
      corrected = run('counter')
    assert.ok(held.some((row) => row.state === 'Занос') && held.at(-1).beta * direction < -12)
    assert.ok(Math.abs(released.at(-1).beta) < 6 && released.at(-1).yawDegS * direction > 10)
    assert.ok(Math.abs(corrected.at(-1).beta) < 1 && Math.abs(corrected.at(-1).yawDegS) < 2)
  }
})

test('Wet slide with TC off: corrections through the keyboard and stick filters have a timing window', () => {
  for (const direction of [1, -1]) {
    const entry = approachTurn(80, 0.72, 1, direction)
    for (const direct of [false, true])
      for (const keyboard of [false, true]) {
        const run = (duration) => catchSlide(entry, direct, keyboard, duration).at(-1)
        const neutral = run(0),
          brief = run(0.1),
          long = run(0.25)
        assert.ok(neutral.beta * direction < -6)
        const caught = direct ? brief : long
        assert.ok(Math.abs(caught.beta) < 2 && Math.abs(caught.yawDegS) < 3)
        if (direct) assert.ok(long.beta * direction > 4)
        else assert.ok(brief.beta * direction < -6)
      }
  }
})

test('Longitudinal slip alone cannot trigger a cornering warning', () => {
  const car = createCar()
  car.u = 25
  for (const w of car.wheels) w.demand = 5
  assert.equal(balance(car).state, '')
})

test('Coast locking builds continuously, opposes slip and respects the torque cap', () => {
  for (const delta of [0.8, -0.8, 20, -20]) {
    const diff = (torque) => differentialTorque(torque, delta)
    assert.ok(Math.abs(diff(-0.001) - diff(0.001)) < 0.001)
    assert.ok(Math.abs(diff(-120)) > Math.abs(diff(120)))
    for (const torque of [-500, -120, -60, 0, 120, 500]) {
      assert.ok(delta * diff(torque) >= 0)
      assert.ok(Math.abs(diff(torque)) <= 32 + 0.22 * Math.abs(torque) + 1e-10)
      assert.equal(diff(torque), -differentialTorque(torque, -delta))
    }
  }
})
