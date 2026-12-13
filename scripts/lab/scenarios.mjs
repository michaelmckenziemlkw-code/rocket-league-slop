import { tick, spec, STEP } from '../../src/drive/gt3.js'
import { profileHeight } from '../../src/drive/profiles.js'
import {
  beta,
  cruise,
  deg,
  pad,
  radialError,
  radius,
  run,
  speed,
  straight,
  steps,
  summarize,
  unit,
} from './protocol.mjs'

const lock = spec.lock
const fullCycle = 1 / 0.7
export const sineEnd = fullCycle + 0.5
export function sine(t) {
  const peak = fullCycle * 0.75
  if (t >= sineEnd) return 0
  const pause = Math.min(0.5, Math.max(0, t - peak))
  return Math.sin((2 * Math.PI * (t - pause)) / fullCycle)
}

export function brake(t, duration) {
  // Midpoint quadrature gives an equal integral at 240 Hz as well.
  return 0.3 * (duration ? unit(0.5 + (0.7 - t - STEP / 2) / duration) : +(t < 0.7))
}

// Bench driver only. A reproducible pulse followed by pursuit of a point
// on the nominal circle. No input from tyre state or grip estimates.
export function correction(start, cue, delay, pulse, duration, neutral) {
  const rack = start.steer / lock
  const response = steps(cue + delay)
  return (s, t) => {
    let steer = rack
    if (steps(t) >= response) {
      if (steps(t) < response + steps(duration)) steer = pulse
      else if (steps(t) < response + steps(duration + neutral)) steer = 0
      else {
        const d = Math.max(8, speed(s) * 0.65)
        const arc = Math.atan2(s.z, -s.x) + d / radius
        const dx = -radius * Math.cos(arc) - s.x
        const dz = radius * Math.sin(arc) - s.z
        const lateral = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)
        steer = Math.atan2(2 * spec.wheelbase * lateral, dx * dx + dz * dz) / lock
      }
    }
    return steer
  }
}

function* turns(wet) {
  const target = [80, 75, 65][wet * 2]
  for (const kmh of [40, 60, target]) {
    const start = pad(wet, kmh)
    const gas = cruise(kmh, start.gas)
    const steer = start.steer / lock
    const base = { wet, start, error: radialError }
    yield run({
      ...base,
      id: 'pad-' + kmh,
      seconds: (2 * Math.PI * radius * 3.6) / kmh,
      control: (s) => ({ gas: gas(s), steer }),
    })
    if (kmh === 60) {
      // Three nominal laps, a progressive unwind and a constant-speed straight.
      const hold = cruise(kmh, start.gas)
      yield run({
        wet,
        start,
        id: 'thermal',
        seconds: 88,
        control: (s, t) => ({ gas: hold(s), steer: steer * unit(1 - (t - 56.55) / 1.45) }),
      })
    }
    if (kmh !== target) continue
    for (const [id, input] of [
      ['lift', {}],
      ['power', { gas: 1 }],
      ['power-free', { gas: 1, tc: false }],
    ])
      yield run({ ...base, id, seconds: 1.5, control: () => ({ steer, ...input }) })
    for (const delay of [Infinity, 100, 250, 450, 650]) {
      const suffix = delay === Infinity ? 'hold' : delay
      const afterGas = correction(start, 0.25, delay / 1000, -0.11, 0.2, 0.25)
      yield run({
        ...base,
        id: 'catch-' + suffix,
        seconds: 4,
        control: (s, t) => ({ gas: +(t < 0.25), tc: false, steer: afterGas(s, t) }),
      })
      // A fixed pulse can end before a slide develops after a change in
      // throttle response. Match the body angle at lift as a separate test.
      if (wet === 1) {
        for (const threshold of [4, 5]) {
          let response, cue
          const event = run({
            ...base,
            id: 'trigger' + threshold + '-' + suffix,
            seconds: 4,
            control: (s, t) => {
              if (!response && Math.abs(beta(s) * deg) >= threshold) {
                cue = t
                response = correction(start, cue, delay / 1000, -0.11, 0.2, 0.25)
              }
              return { gas: response ? 0 : 1, tc: false, steer: response ? response(s, t) : steer }
            },
          })
          if (!response) throw Error('Power slide threshold not reached')
          event.cueS = cue
          yield event
        }
      }
      const afterBrake = correction(start, 0.6, delay / 1000, -0.045, 0.15, 0)
      for (const ms of [0, 400, 800])
        yield run({
          ...base,
          id: 'trail-' + ms + '-' + suffix,
          seconds: 4,
          control: (s, t) => ({ brake: brake(t, ms / 1000), steer: afterBrake(s, t) }),
        })
    }
  }
}

const smooth = (t) => t ** 3 * (10 + t * (6 * t - 15))
export const lane = (z) => 3.5 * (smooth(unit((z - 12) / 28)) - smooth(unit((z - 52) / 28)))
const slalom = (z) => 2.65 * (z < 65 ? smooth(unit(z / 65)) : Math.cos((Math.PI * (z - 65)) / 42))

function* handling(wet) {
  const start = straight(wet, 80)
  yield run({
    wet,
    start,
    id: 'step',
    seconds: 3,
    control: (_, t) => ({ steer: t < 1.5 ? 3 / deg / lock : 0, gas: start.gas }),
  })
  for (const dir of [1, -1])
    yield run({
      wet,
      start,
      id: dir === 1 ? 'sine-left' : 'sine-right',
      seconds: 4,
      control: (_, t) => ({ steer: (dir * 7 * sine(t)) / deg / lock }),
    })
  for (const [id, line, end] of [
    ['lane', lane, 105],
    ['slalom', slalom, 359],
  ]) {
    const gas = cruise(80, start.gas)
    yield run({
      wet,
      start,
      id,
      seconds: 25,
      error: (s) => s.x - line(s.z),
      finish: (s) => s.z >= end,
      control: (s) => {
        const d = Math.max(9, s.u * 0.5)
        const error = line(s.z + d) - s.x - s.yaw * d
        return { gas: gas(s), steer: (2 * spec.wheelbase * error) / (lock * d * d) }
      },
    })
  }
}

// Cosine kerb under both left wheels. The long half-cosine joins two flat
// planes with continuous grade, a compression at entry and a crest at exit.
const obstacle = { x: 0.85, z: 15, width: 1.55, length: 2.4, height: 0.045 }
const kerb = (x, z) => profileHeight(obstacle, x, z)
const crest = (_, z) => 2 * (1 - Math.cos(Math.PI * unit((z - 20) / 100)))

function* straightRuns(wet) {
  const start = straight(wet, 100)
  for (const fraction of [20, 40, 60, 80, 100, 0]) {
    yield run({
      wet,
      start,
      id: 'stop-' + (fraction || 'locked'),
      seconds: 18,
      control: () => ({ brake: fraction ? fraction / 100 : 1, abs: !!fraction }),
      finish: (s) => !speed(s),
    })
  }
  for (const sign of [-1, 1]) {
    const road = (_, z) => {
      const dz = Math.max(0, z - 5)
      return sign * 0.06 * (dz < 80 ? (dz * dz) / 160 : dz - 40)
    }
    const car = structuredClone(start)
    const gas = cruise(100, car.gas)
    for (let i = 0; i < steps(8); i++) tick(car, { wet, gas: gas(car) }, road)
    if (car.z < 100 || Math.abs(speed(car) * 3.6 - 100) > 0.05) throw Error('Grade approach failed')
    yield run({
      wet,
      start: car,
      id: sign < 0 ? 'downhill' : 'uphill',
      seconds: 12,
      road,
      control: () => ({ brake: 1 }),
      finish: (s) => !speed(s),
    })
  }
  for (const [id, road, kmh, seconds] of [
    ['kerb', kerb, 72, 2],
    ['crest', crest, 144, 4.5],
  ]) {
    const car = straight(wet, kmh)
    yield run({
      wet,
      start: car,
      id,
      seconds,
      road,
      error: (s) => s.x,
      control: () => ({ gas: car.gas }),
    })
  }
}

export function* scenarios() {
  for (const wet of [0, 0.5, 1]) {
    yield* turns(wet)
    yield* handling(wet)
    yield* straightRuns(wet)
  }
}

function at(rows, t, key) {
  const i = Math.floor(t / STEP)
  const fraction = t / STEP - i
  return rows[i][key] + (rows[i + 1][key] - rows[i][key]) * fraction
}

export function metrics(experiment) {
  const result = summarize(experiment)
  result.cueS = experiment.cueS ?? null
  const { rows, id } = experiment
  if (id.startsWith('sine-')) {
    result.residual1DegS = at(rows, sineEnd + 1, 'yawDegS')
    result.residual175DegS = at(rows, sineEnd + 1.75, 'yawDegS')
  }
  if (id === 'step') {
    const yaw = rows[steps(1.5)].yawDegS
    result.step90S = rows.find((r) => r.yawDegS >= 0.9 * yaw).t
  }
  return result
}
