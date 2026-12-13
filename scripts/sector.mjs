// Look-ahead test driver only. The client never imports this controller.
import { newTrial, stepTrial } from '../src/drive/trial.js'
import { spaPoint } from '../src/drive/spa.js'
import { STEP, spec } from '../src/drive/gt3.js'

const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
function pace(s, wet) {
  const factor = Math.sqrt(1 - 0.33 * wet)
  // Braking envelope before the hairpin, then a short lift at the dip.
  const source =
    s < 266
      ? Math.sqrt((9 * factor) ** 2 + 2 * 6 * factor ** 2 * Math.max(0, 216 - s))
      : 34 * factor
  const bottom =
    s < 825 ? Math.sqrt((32 * factor) ** 2 + 2 * 5 * factor ** 2 * (825 - s)) : 32 * factor
  return s < 266
    ? source
    : s < 320
      ? 10 * factor + (s - 266) * 0.32
      : s < 1190
        ? Math.min(46 * factor, bottom)
        : 52 * factor
}
export function pilot(t, wet) {
  const s = t.car
  const distance = clamp(0.5 * s.u + 1.5, 5, 26)
  const q = spaPoint(t.station + distance)
  const dx = q.x - s.x,
    dz = q.z - s.z
  const cross = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)
  const steer = Math.atan2(2 * spec.wheelbase * cross, dx * dx + dz * dz)
  const error = pace(t.station, wet) - s.u
  return {
    wet,
    steer: clamp((steer * (1 + 0.0005 * s.u ** 2)) / spec.lock, -1, 1),
    gas: clamp(0.15 + 0.45 * error, 0, 1),
    brake: clamp(-0.16 * error, 0, 1),
  }
}
export function sector(wet = 0, observe) {
  const t = newTrial('spa')
  let min = Infinity,
    max = 0,
    deviation = 0,
    lowAt,
    highAt
  for (let i = 0; i < 110 / STEP && !t.impact && t.result === null; i++) {
    const input = pilot(t, wet)
    stepTrial(t, input)
    const load = t.car.wheels.reduce((sum, w) => sum + w.load, 0) / 1000
    if (t.station > 890 && t.station < 1050 && load > max) {
      max = load
      highAt = t.station
    }
    if (t.station > 1050 && t.station < 1200 && load < min) {
      min = load
      lowAt = t.station
    }
    deviation = Math.max(deviation, Math.abs(t.lateral))
    observe?.(t, input, load, i)
  }
  return {
    time: t.time,
    finish: t.result !== null,
    hit: t.impact,
    invalid: t.invalid,
    at: t.station,
    deviation,
    max,
    highAt,
    min,
    lowAt,
  }
}
if (import.meta.main) {
  const trace = process.argv.includes('--trace')
  if (trace)
    console.log(
      'wet,time,station,x,y,z,offset,kmh,steer,totalKN,travelFLmm,travelFRmm,travelRLmm,travelRRmm',
    )
  const data = [0, 0.5, 1].map((wet) =>
    sector(wet, (t, input, load, i) => {
      if (!trace || i % 4) return
      const c = t.car
      console.log(
        [
          wet,
          t.time,
          t.station,
          c.x,
          c.heave,
          c.z,
          t.lateral,
          3.6 * c.u,
          c.steer,
          load,
          ...c.wheels.map((w) => w.travel * 1000),
        ]
          .map((x) => x.toFixed(5))
          .join(','),
      )
    }),
  )
  if (!trace) console.table(data)
}
