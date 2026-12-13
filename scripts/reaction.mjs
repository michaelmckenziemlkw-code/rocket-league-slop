// Sweep stick corrections on one identical wet 50 m corner entry.
// The pursuit driver lives here and in the test lab, never in the car.
import { steering } from '../src/drive/controls.js'
import { tick, spec } from '../src/drive/gt3.js'
import { pad, beta, deg, steps, radialError, run, summarize } from './lab/protocol.mjs'
import { correction } from './lab/scenarios.mjs'
import { csv } from './lab/csv.mjs'

const start = pad(1, 65)
const rack = start.steer / spec.lock
let trigger = 0
while (Math.abs(beta(start)) * deg < 5) {
  if (++trigger > steps(2)) throw Error('Power slide did not start')
  tick(start, { wet: 1, tc: false, steer: rack, gas: 1 })
}

// After neutral, seek the pursuit angle using only physically attainable
// stick input. Both modes keep their speed and slew-rate limits throughout.
function seekStick(filter, target) {
  let lo = -1,
    hi = 1
  if (filter(lo) >= target) return lo
  if (filter(hi) <= target) return hi
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2
    if (filter(mid) < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export function attempt(direct, delay, magnitude, duration) {
  let previous = rack
  const driver = correction(start, 0, delay, -magnitude, duration, 0.25)
  const id = direct ? 'direct' : 'progressive'
  const result = run({
    id,
    start,
    wet: 1,
    seconds: 4,
    error: radialError,
    control(s, t) {
      const filter = (stick) => steering(previous, 0, stick, s.u, direct)
      const phase = steps(t) - steps(delay)
      const stick =
        phase >= 0 && phase < steps(duration)
          ? -magnitude
          : phase >= steps(duration) && phase < steps(duration + 0.25)
            ? 0
            : seekStick(filter, driver(s, t))
      previous = filter(stick)
      return { steer: previous, tc: false }
    },
  })
  const { maxBetaDeg, maxErrorM, recoverS, returnS } = summarize(result)
  const minRackDeg = Math.min(
    ...result.rows.slice(0, steps(delay + duration + 0.25) + 1).map((r) => r.rackDeg),
  )
  return {
    id,
    triggerS: trigger / steps(1),
    delay,
    magnitude,
    duration,
    minRackDeg,
    maxBetaDeg,
    maxErrorM,
    recoverS,
    returnS,
  }
}

if (import.meta.main) {
  const runs = []
  for (const direct of [false, true])
    for (const delay of [0.1, 0.25, 0.45, 0.65]) {
      const batch = []
      for (const magnitude of [0.4, 0.55, 0.7, 0.85, 1])
        for (let i = 2; i <= 10; i++) batch.push(attempt(direct, delay, magnitude, i / 20))
      runs.push(...batch)
      const success = batch.filter((r) => r.returnS !== null).sort((a, b) => a.returnS - b.returnS)
      if (!process.argv.includes('--csv'))
        console.log(
          batch[0].id,
          delay,
          batch.filter((r) => r.recoverS !== null).length,
          success.length,
          success[0] ?? '',
        )
    }
  if (process.argv.includes('--csv')) process.stdout.write(csv(runs))
}
