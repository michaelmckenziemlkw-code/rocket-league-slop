import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { weights } from '../src/audio/mix.js'
import { telemetry } from '../src/audio/telemetry.js'
import layout from '../src/audio/bank.json' with { type: 'json' }
import { STEP } from '../src/drive/spec.js'
import { newTrial, stepTrial } from '../src/drive/trial.js'

test('FLAC layout consumes all channels and preserves complete four-stroke cycles', () => {
  const data = readFileSync(new URL('../src/audio/bank.flac', import.meta.url))
  assert.equal(data.toString('ascii', 0, 4), 'fLaC')
  const stream = data.readBigUInt64BE(18)
  assert.equal(Number(stream >> 44n), 24000)
  let head = 0
  for (const [offset, length, channels] of Object.values(layout)) {
    assert.equal(offset, head)
    assert.ok(length > 0 && [1, 2].includes(channels))
    head += length * channels
  }
  assert.equal(head, Number(stream & 0xfffffffffn))
  for (const name of [
    'low',
    'throat',
    'pull',
    'howl',
    'peak',
    'coast',
    'trailing',
    'induction',
    'idle',
  ]) {
    assert.equal(layout[name][1] % 1200, 0)
  }
})

test('crossfades are continuous across the rev range', () => {
  let last = weights(0)
  for (let rpm = 1; rpm <= 9500; rpm++) {
    const w = weights(rpm)
    assert.ok(Math.abs(w.reduce((a, b) => a + b) - 1) < 1e-8)
    assert.ok(w.every((x, i) => x >= 0 && Math.abs(last[i] - x) < 0.002))
    assert.ok(w.filter(Boolean).length <= 2)
    last = w
  }
})

test('audio captures gear changes at different frame rates without altering the simulation', () => {
  function run(stride) {
    const t = newTrial('brake')
    const tap = telemetry()
    let shifts = 0
    for (let i = 0; i < 6 / STEP; i++) {
      stepTrial(t, { gas: 1, brake: 0, steer: 0, tc: true, wet: 0 })
      if (!stride) continue
      tap.step(t, STEP)
      if (i % stride === 0) {
        const frame = tap.frame(t, {}, 0, false)
        shifts += frame.shift
        for (const x of Object.values(frame))
          if (typeof x === 'number') assert.ok(Number.isFinite(x))
      }
    }
    if (stride) assert.equal(shifts, 2)
    return t
  }
  const baseline = run(0)
  for (const stride of [1, 4, 10]) assert.deepEqual(run(stride), baseline)
})

test('sliding rubber needs contact and impact plays only once until reset', () => {
  const t = newTrial('spa')
  const tap = telemetry()
  const sample = () => {
    tap.step(t, STEP)
    return tap.frame(t, {}, 0, false)
  }
  const w = t.car.wheels.find((w) => w.side > 0)
  Object.assign(w, { usage: 1, forward: 0, across: 5, load: w.staticLoad, surfaceGrip: 1 })
  assert.equal(sample().left, 1)
  assert.equal(sample().right, 0)
  w.surfaceGrip = 0.87
  assert.ok(sample().kerb > 0)
  w.load = 0
  assert.equal(sample().left, 0)
  t.impact = true
  assert.ok(sample().hit > 0)
  assert.equal(sample().hit, 0)
  tap.reset(t.car)
  assert.ok(sample().hit > 0)
})
