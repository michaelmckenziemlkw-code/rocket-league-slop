import { createCar, tick, STEP } from '../../src/drive/gt3.js'

export const deg = 180 / Math.PI
export const steps = (t) => Math.round(t / STEP)
export const speed = (s) => Math.hypot(s.u, s.v)
export const unit = (x) => Math.max(0, Math.min(1, x))
export const beta = (s) => Math.atan2(s.v, s.u)
export const radius = 50
export const radialError = (s) => Math.hypot(s.x, s.z) - radius

// The only longitudinal feedback on the pad is the test driver's gas pedal.
// Keep the integrator local to each branch, outside the vehicle state.
export function cruise(kmh, trim) {
  return (s) => {
    const error = kmh / 3.6 - speed(s)
    trim = unit(trim + 1.5 * STEP * error)
    return unit(trim + 0.9 * error)
  }
}

function launch(wet, kmh) {
  const car = createCar()
  for (let i = 0; i < steps(16) && speed(car) * 3.6 < kmh; i++) tick(car, { wet, gas: 1 })
  if (speed(car) * 3.6 < kmh) throw Error('Failed to launch at ' + kmh)
  return car
}

export function straight(wet, kmh) {
  const car = launch(wet, kmh)
  const pedal = cruise(kmh, 0.15)
  for (let i = 0; i < steps(4); i++) tick(car, { wet, gas: pedal(car) })
  if (Math.abs(speed(car) * 3.6 - kmh) > 0.05) throw Error('Unsettled approach at ' + kmh)
  car.z = 0
  return car
}

// Reproduce the approach in cornering.mjs but retain the complete state,
// including wheel speeds, temperatures and transients, for forked runs.
export function pad(wet, kmh) {
  const initial = launch(wet, kmh)
  let low = 0,
    high = 0.24
  for (let i = 0; i < 15; i++) {
    const steer = (low + high) / 2
    const s = structuredClone(initial)
    const pedal = cruise(kmh, s.gas)
    for (let j = 1; j <= steps(6); j++)
      tick(s, { wet, gas: pedal(s), steer: steer * unit((j * STEP) / 1.5) })
    const actual = speed(s) / s.rate
    if (Math.abs(actual - radius) < 0.02) {
      if (Math.abs(speed(s) - kmh / 3.6) > 0.05 || Math.abs(s.ay - s.rate * s.u) > 0.03)
        throw Error('Unsettled pad entry')
      // Rigid transform on a featureless flat plane. Velocity is tangent to
      // the circle at (-50, 0). Aligning the body instead biases the error.
      s.x = -radius
      s.z = 0
      s.yaw = -beta(s)
      return s
    }
    if (actual > radius) low = steer
    else high = steer
  }
  throw Error(`50 m target not reached at ${kmh} km/h, wet=${wet}`)
}

function sample(s, t, error, a) {
  const row = {
    t,
    x: s.x,
    z: s.z,
    errorM: error?.(s) ?? null,
    kmh: speed(s) * 3.6,
    betaDeg: beta(s) * deg,
    yawDegS: s.rate * deg,
    ax: a?.ax ?? null,
    ay: a?.ay ?? null,
    rackDeg: s.steer * deg,
    pitchDeg: s.pitch * deg,
    rollDeg: s.roll * deg,
    gas: s.gas,
    brake: s.brake,
    abs: +s.abs,
    tc: s.tc,
    axleNm: s.axleTorque,
    diffNm: s.diffTorque,
  }
  let total = 0
  for (const [i, w] of s.wheels.entries()) {
    const p = ['FL', 'FR', 'RL', 'RR'][i]
    row[p + 'SteerDeg'] = (w.heading ?? w.steer) * deg
    row[p + 'CamberDeg'] = w.camber == null ? null : w.camber * deg
    row[p + 'Fz'] = w.load
    row[p + 'Fx'] = w.fx
    row[p + 'Fy'] = w.fy
    row[p + 'TravelMm'] = w.travel * 1000
    row[p + 'AlphaDeg'] = w.angle * deg
    row[p + 'Kappa'] = w.slip
    row[p + 'AbsPressure'] = w.pressure
    row[p + 'SurfaceC'] = w.surfaceTemp ?? null
    row[p + 'CarcassC'] = w.carcassTemp ?? null
    row[p + 'Bar'] = w.pressureBar ?? null
    total += w.load
    if (w.load < 0 || (!w.load && (w.fx || w.fy))) throw Error('Invalid detached wheel response')
  }
  row.sumFzN = total
  for (const v of Object.values(row))
    if (v !== null && !Number.isFinite(v)) throw Error('Non-finite measurement at t=' + t)
  return row
}

// Process one complete run at a time. Full-resolution rows stay available
// for metrics even when only a compact set of traces will be published.
export function run({ id, start, wet, seconds, control, road, error, finish }) {
  const s = structuredClone(start)
  const rows = [sample(s, 0, error)]
  for (let i = 0; i < steps(seconds); i++) {
    const { u, v, yaw } = s
    tick(s, { wet, ...control(s, i * STEP) }, road)
    // Resolve both velocity vectors in the pre-step frame. Captures drag,
    // the change of heading and grade, without reading the load-transfer input.
    const c = Math.cos(s.yaw - yaw),
      d = Math.sin(s.yaw - yaw)
    const ax = (s.u * c - s.v * d - u) / STEP
    const ay = (s.v * c + s.u * d - v) / STEP
    rows.push(sample(s, (i + 1) * STEP, error, { ax, ay }))
    if (finish?.(s)) break
  }
  if (finish && !finish(s)) throw Error(`Incomplete ${id} at wet=${wet}`)
  return { id, wet, rows, onPad: error === radialError, distance: s.distance - start.distance }
}

// First excursion past 5°. Record the start of the final sustained recovery
// so a brief crossing through zero during a tankslapper never counts.
export function recovery(rows) {
  const event = rows.findIndex((r) => Math.abs(r.betaDeg) >= 5)
  const start = event < 0 ? null : rows[event].t
  const settle = (line) => {
    if (event < 0) return null
    let i = rows.length - 1
    while (i > event) {
      const r = rows[i]
      const yawError = r.yawDegS - ((r.kmh / 3.6) * deg) / radius
      if (Math.abs(r.betaDeg) > 3 || Math.abs(yawError) > 5 || (line && Math.abs(r.errorM) > 0.75))
        break
      i--
    }
    return i + 1 + steps(0.25) < rows.length ? rows[i + 1].t - start : null
  }
  return { slideAtS: start, recoverS: settle(false), returnS: settle(true) }
}

export function summarize({ id, wet, rows, distance, onPad }) {
  const first = rows[0],
    last = rows.at(-1)
  const max = (k) => Math.max(...rows.map((r) => Math.abs(r[k])))
  const hasLine = first.errorM !== null
  const times = onPad ? recovery(rows) : {}
  const peak = (k) =>
    rows.reduce(
      (a, r) => Math.max(a, r['FL' + k], r['FR' + k], r['RL' + k], r['RR' + k]),
      -Infinity,
    )
  const total = rows.map((r) => r.sumFzN)
  return {
    id,
    wet,
    seconds: last.t,
    startKmh: first.kmh,
    endKmh: last.kmh,
    distanceM: distance,
    startRackDeg: first.rackDeg,
    startRadiusM: onPad ? (first.kmh * deg) / (3.6 * first.yawDegS) : null,
    maxBetaDeg: max('betaDeg'),
    endBetaDeg: last.betaDeg,
    maxYawDegS: max('yawDegS'),
    maxAx: max('ax'),
    maxAy: max('ay'),
    maxErrorM: hasLine ? max('errorM') : null,
    endErrorM: last.errorM,
    rmsErrorM: hasLine
      ? Math.sqrt(rows.reduce((a, r) => a + r.errorM ** 2, 0) / rows.length)
      : null,
    slideAtS: times.slideAtS ?? null,
    recoverS: times.recoverS ?? null,
    returnS: times.returnS ?? null,
    pedalS: rows.slice(1).reduce((a, r) => a + r.brake * STEP, 0),
    absS: rows.slice(1).reduce((a, r) => a + r.abs * STEP, 0),
    peakTC: max('tc'),
    minSumFzN: Math.min(...total),
    maxSumFzN: Math.max(...total),
    maxWheelN: peak('Fz'),
    maxTravelMm: peak('TravelMm'),
    airMs:
      1000 * STEP * rows.slice(1).filter((r) => !r.FLFz || !r.FRFz || !r.RLFz || !r.RRFz).length,
    maxSurfaceC: first.FLSurfaceC === null ? null : peak('SurfaceC'),
    step90S: null,
    residual1DegS: null,
    residual175DegS: null,
  }
}
