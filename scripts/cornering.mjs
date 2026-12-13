import { createCar, tick, STEP, spec } from '../src/drive/gt3.js'
import { steering } from '../src/drive/controls.js'
import { balance } from '../src/drive/balance.js'
import { approachTurn } from './transients.mjs'

const degrees = 180 / Math.PI
const speed = (car) => Math.hypot(car.u, car.v)
const steps = (seconds) => Math.round(seconds / STEP)

// Measure steady curvature using the speed of the centre of mass.
// The throttle servo is confined to the test bench.
function hold(car, wet, target, steer, seconds) {
  const initial = car.steer / spec.lock
  let trim = car.gas
  for (let i = 1; i <= steps(seconds); i++) {
    const error = target - speed(car)
    trim = Math.min(1, Math.max(0, trim + error * STEP * 1.5))
    const gas = Math.min(1, Math.max(0, trim + error * 0.9))
    const rack = initial + (steer - initial) * Math.min(1, (i * STEP) / 1.5)
    tick(car, { wet, gas, steer: rack })
  }
  if (Math.abs(speed(car) - target) > 0.05 || Math.abs(car.ay - car.rate * car.u) > 0.03)
    throw Error('Turn did not settle')
  return {
    rackDeg: car.steer * degrees,
    radius: speed(car) / car.rate,
    g: (speed(car) * car.rate) / 9.81,
    ...balance(car),
  }
}

function launch(wet, target) {
  const car = createCar()
  for (let i = 0; i < steps(12) && speed(car) < target; i++) tick(car, { wet, gas: 1 })
  return car
}

export function sweep(wet, direction = 1) {
  const target = 80 / 3.6
  const car = launch(wet, target)
  return [0.08, 0.12, 0.16, 0.22, 0.26, 0.3, 0.34, 0.42, 0.55, 0.3, 0.12].map((rack) =>
    hold(car, wet, target, rack * direction, 6),
  )
}

export function circle(wet, kmh, radius = 50) {
  const target = kmh / 3.6
  const start = launch(wet, target)
  let low = 0,
    high = 0.24
  for (let i = 0; i < 15; i++) {
    const steer = (low + high) / 2
    const result = hold(structuredClone(start), wet, target, steer, 6)
    if (Math.abs(result.radius - radius) < 0.02) return result
    if (result.radius > radius) low = steer
    else high = steer
  }
  throw Error('Radius not reached on the rising branch')
}

function sample(car, t) {
  const { beta, state } = balance(car)
  const data = {
    t,
    kmh: speed(car) * 3.6,
    beta,
    yawDegS: car.rate * degrees,
    rollDeg: car.roll * degrees,
    pitchDeg: car.pitch * degrees,
    ax: car.ax,
    ay: car.ay,
    rackDeg: car.steer * degrees,
    gas: car.gas,
    brake: car.brake,
    abs: +car.abs,
    tc: car.tc,
    axleNm: car.axleTorque,
    diffNm: car.diffTorque,
    state,
  }
  car.wheels.forEach((w, i) => {
    const prefix = ['FL', 'FR', 'RL', 'RR'][i]
    const metrics = {
      Fz: w.load,
      travelMm: w.travel * 1000,
      alphaDeg: w.angle * degrees,
      kappa: w.slip,
      Fx: w.fx,
      Fy: w.fy,
      pressure: w.pressure,
      demand: w.demand,
    }
    for (const [key, value] of Object.entries(metrics)) data[prefix + key] = value
  })
  return data
}

export function trace(entry, input, seconds = 1.5) {
  const car = structuredClone(entry.car)
  const rows = [sample(car, 0)]
  for (let i = 0; i < steps(seconds); i++) {
    const control = typeof input === 'function' ? input(i, car) : input
    tick(car, { wet: entry.wet, steer: entry.steer, ...control })
    rows.push(sample(car, (i + 1) * STEP))
  }
  return rows
}

export function recovery(entry, event, delay, correction) {
  const pulse = -Math.sign(entry.steer) * 0.045
  return trace(
    entry,
    (i) => {
      if (i < steps(delay) || correction === 'hold') return event
      const release = { tc: event.tc }
      if (correction === 'release') return release
      if (correction === 'unwind') return { ...release, steer: 0 }
      return { ...release, steer: i < steps(delay) + 46 ? pulse : 0 }
    },
    delay + 1,
  )
}

// Same wet power slide, change only the driver's steering command after
// lifting off. Start from the rack position at the end of the throttle burst.
export function catchSlide(entry, direct, keyboard, duration) {
  let rack = entry.steer
  return trace(
    entry,
    (i, car) => {
      const elapsed = i - steps(0.3)
      if (elapsed < 0) return { gas: 1, tc: false }
      const turn = elapsed < steps(duration) ? -Math.sign(entry.steer) : 0
      rack = steering(rack, keyboard ? turn : 0, keyboard ? 0 : turn * 0.75, car.u, direct)
      return { steer: rack, tc: false }
    },
    1.3,
  )
}

function summary(rows) {
  const last = rows.at(-1)
  const peak = Math.max(...rows.map((r) => Math.abs(r.beta)))
  return { peak, beta: last.beta, yawDegS: last.yawDegS }
}
function display(rows) {
  console.table(
    rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k, typeof v === 'number' ? v.toFixed(3) : v]),
      ),
    ),
  )
}

if (import.meta.main) {
  const csv = process.argv.includes('--trace')
  if (!csv) {
    for (const wet of [0, 0.5, 1]) {
      console.log('wet', wet)
      display(sweep(wet))
      display(
        (wet === 1
          ? [40, 50, 60, 65]
          : wet === 0
            ? [40, 50, 60, 70, 75, 80]
            : [40, 50, 60, 70, 75]
        ).map((kmh) => ({ kmh, ...circle(wet, kmh) })),
      )
    }
  }
  const results = []
  let header = true
  for (const [kmh, g, wet, delay] of [
    [108, 0.9, 0, 0.7],
    [108, 1, 0, 0.7],
    [80, 0.72, 1, 0.3],
  ]) {
    const entry = approachTurn(kmh, g, wet)
    if (csv) {
      for (const [name, input] of Object.entries({
        lift: {},
        braking: { brake: 0.3 },
        power: { gas: 1 },
        spin: { gas: 1, tc: false },
      })) {
        for (const row of trace(entry, input)) {
          if (header) console.log(['entryKmh', 'g', 'wet', 'event', ...Object.keys(row)].join(','))
          header = false
          console.log([kmh, g, wet, name, ...Object.values(row)].join(','))
        }
      }
    } else {
      if (wet) {
        const devices = []
        for (const direct of [false, true])
          for (const keyboard of [true, false]) {
            for (const duration of [0, 0.1, 0.25]) {
              devices.push({
                direct,
                keyboard,
                duration,
                ...summary(catchSlide(entry, direct, keyboard, duration)),
              })
            }
          }
        display(devices)
      }
      const event = wet ? { gas: 1, tc: false } : { brake: 0.3 }
      for (const action of ['hold', 'release', 'unwind', 'counter']) {
        results.push({
          kmh,
          g,
          wet,
          delay,
          action,
          ...summary(recovery(entry, event, delay, action)),
        })
      }
    }
  }
  if (!csv) display(results)
}
