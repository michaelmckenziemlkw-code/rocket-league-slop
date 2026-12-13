import { plot } from './tyre-plot.mjs'
import { contact, tyreState } from '../src/drive/tyres.js'

const dt = 1 / 240

// A flat-belt tyre rig at a nominal 3.8 kN, with a wheel-speed servo.
// Independent of the car, suspension and all driver aids.
export function wheel(forward = 25, overrides = {}) {
  const radius = 0.33
  return {
    ...tyreState(true),
    front: true,
    radius,
    staticLoad: 3800,
    load: 3800,
    compression: 0.014,
    inertia: 1.55,
    spin: 0,
    omega: forward / radius,
    ...overrides,
  }
}

export function settle(across, kappa = 0, overrides = {}, wet = 0) {
  const w = wheel(25, overrides)
  const target = (25 + kappa * Math.hypot(25, 2.1)) / w.radius
  for (let i = 0; i < 60; i++) {
    const motor = w.fx * w.radius + ((target - w.omega) * w.inertia) / dt
    contact(w, 25, across, motor, 0, wet, dt)
  }
  if (Math.abs(w.slip - kappa) > 0.0001) throw Error('Wheel speed did not converge')
  return w
}

function row(w, t = 0) {
  return {
    t,
    kappa: w.slip,
    alphaDeg: (w.angle * 180) / Math.PI,
    Fx: w.fx,
    Fy: w.fy,
    Mz: w.aligningMoment,
    trailMm: w.trail * 1000,
    deflectionMm: w.deflection * 1000,
    treadC: w.surfaceTemp,
    coreC: w.carcassTemp,
    pressureBar: w.pressureBar,
    slipW: w.slipPower,
  }
}

function experiments() {
  const traces = { dry: [], combined: [], wet: [], lateral: [], lock: [] }
  // Start every point on a force curve at the same warm condition.
  for (let i = 0; i <= 100; i++) {
    traces.dry.push(row(settle(0, i / 200)))
    traces.combined.push(row(settle(-2, i / 200)))
    traces.wet.push(row(settle(0, i / 200, {}, 1)))
    traces.lateral.push(row(settle(-Math.hypot(25, 2.1) * Math.tan((i * Math.PI) / 900))))
  }
  // Keep the belt moving. Apply a locking brake, then spin the wheel
  // back up to rolling speed with contact torque alone.
  const w = wheel()
  traces.lock.push(row(w))
  for (let i = 1; i <= 40 / dt; i++) {
    contact(w, 25, 0, 0, i <= 4 / dt ? 6000 : 0, 0, dt)
    if (i % 24 === 0) traces.lock.push(row(w, i * dt))
  }
  return traces
}

if (import.meta.main) {
  const data = experiments()
  if (process.argv.includes('--svg')) console.log(plot(data))
  else {
    console.log(['series', ...Object.keys(data.dry[0])].join(','))
    for (const [series, samples] of Object.entries(data)) {
      for (const sample of samples) console.log([series, ...Object.values(sample)].join(','))
    }
  }
}
