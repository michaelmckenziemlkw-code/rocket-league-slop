import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP, createCar, tick } from '../src/drive/gt3.js'
import { steering } from '../src/drive/controls.js'
import { beta, deg, pad, radialError, recovery, run, steps } from '../scripts/lab/protocol.mjs'
import { brake, correction, lane, sine, sineEnd } from '../scripts/lab/scenarios.mjs'

test('Matched pad starts at the same tangent and forks without changing its approach', () => {
  const start = pad(0, 60)
  assert.equal(radialError(start), 0)
  assert.ok(Math.abs(start.yaw + beta(start)) < 1e-12)
  const copy = structuredClone(start)
  const steer = correction(start, 0.6, 0.25, -0.045, 0.15, 0)
  const { rows } = run({
    id: 'brake',
    wet: 0,
    start,
    seconds: 1,
    error: radialError,
    control: (s, t) => ({ steer: steer(s, t), brake: brake(t, 0.4) }),
  })
  assert.deepEqual(copy, start)
  assert.equal(rows.length, steps(1) + 1)
  assert.ok(Math.abs(rows[steps(0.85)].rackDeg - start.steer * deg) < 1e-10)
  assert.ok(rows[steps(0.85) + 1].rackDeg < start.steer * deg)
  const r = rows[steps(0.2)]
  assert.ok(r.ax < 0 && r.ay > 0)
  assert.ok(Math.abs(r.sumFzN - r.FLFz - r.FRFz - r.RLFz - r.RRFz) < 1e-9)
  assert.equal(rows[0].ax, null)
})

test('All brake command integrals match, dwell occurs at the second peak, lane returns to zero', () => {
  for (const duration of [0, 0.4, 0.8]) {
    let area = 0
    for (let i = 0; i < steps(1.5); i++) area += STEP * brake(i * STEP, duration)
    assert.ok(Math.abs(area - 0.21) < 1e-12)
  }
  assert.equal(sine(0), 0)
  assert.equal(sine(0.25 / 0.7), 1)
  const peak = 0.75 / 0.7
  for (const dt of [0, 0.25, 0.5]) assert.equal(sine(peak + dt), -1)
  assert.equal(sine(sineEnd), 0)
  assert.deepEqual([0, 12, 40, 52, 80, 105].map(lane), [0, 0, 3.5, 3.5, 0, 0])
})

test('A momentary zero crossing or a missed line does not count as a sustained return', () => {
  const rows = Array.from({ length: steps(1) + 1 }, (_, i) => ({
    t: i * STEP,
    kmh: 72,
    yawDegS: 0.4 * deg,
    betaDeg: i === 12 ? -6 : i === 48 ? 7 : 0,
    errorM: i < 120 ? 2 : 0,
  }))
  const r = recovery(rows)
  assert.equal(r.slideAtS, 12 * STEP)
  assert.equal(r.recoverS, 49 * STEP - r.slideAtS)
  assert.equal(r.returnS, 120 * STEP - r.slideAtS)
  assert.equal(recovery(rows.slice(0, 180)).returnS, null)
  assert.equal(recovery(rows.slice(0, 181)).returnS, r.returnS)
  assert.equal(recovery(rows.slice(49)).slideAtS, null)
})

test('Frame batching preserves the complete state for aligned constant inputs at 30–240 Hz', () => {
  function replay(fps) {
    const s = createCar()
    let rack = 0,
      step = 0
    for (let frame = 0; frame < fps * 8; frame++) {
      const t = frame / fps
      const input = { wet: 0.5, gas: t < 5 ? 1 : 0, brake: t >= 6 ? 0.65 : 0 }
      const stick = t < 4 ? 0 : t < 5 ? 0.65 : t < 6 ? -0.5 : 0
      // Count completed fixed intervals. All command edges are frame boundaries.
      const due = Math.floor(((frame + 1) * steps(1)) / fps)
      while (step < due) {
        rack = steering(rack, 0, stick, s.u)
        tick(s, { ...input, steer: rack })
        step++
      }
    }
    assert.equal(step, steps(8))
    return s
  }
  const reference = replay(240)
  assert.ok(reference.distance > 80)
  for (const fps of [30, 60, 120, 165]) assert.deepEqual(replay(fps), reference)
})

test('Path curvature separates turn-in saturation, a lift and a power slide', async () => {
  const { phases } = await import('../scripts/phases.mjs')
  const rows = phases()
  const at = (id, t = 1) => rows.find((r) => r.id === id && r.t === t)
  for (const phase of ['entry', 'turn']) {
    const normal = at(phase + '-9.7')
    const wide = at(phase + '-17.8')
    assert.ok(wide.outerFrontDemand > 1 && wide.outerRearDemand < 1)
    assert.ok(wide.radiusM > normal.radiusM)
  }
  assert.ok(at('lift', 0.15).outerRearFx < 0 && at('steady', 0.15).outerRearFx > 0)
  assert.ok(at('lift', 0.15).outerRearFz < at('steady', 0.15).outerRearFz)
  assert.ok(at('lift').betaDeg < at('steady').betaDeg - 1)
  assert.ok(at('exit').radiusM > at('maintain').radiusM + 10)
  assert.ok(at('oversteer').yawDegS > at('exit').yawDegS + 10)
  assert.ok(at('oversteer').outerRearDemand > 1)
})
