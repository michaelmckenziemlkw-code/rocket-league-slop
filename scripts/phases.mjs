// Look at the path curvature of the mass centre. Yaw alone may increase
// while the trajectory runs wide if sideslip is changing at the same time.
import { tick, STEP, spec } from '../src/drive/gt3.js'
import { approachTurn } from './transients.mjs'
import { straight, pad, speed, beta, deg, steps } from './lab/protocol.mjs'
import { csv } from './lab/csv.mjs'

function phase(start, id, rackDeg, input) {
  const s = structuredClone(start)
  const rows = []
  let previous = s.yaw + beta(s)
  for (let i = 1; i <= steps(1.5); i++) {
    const before = speed(s)
    tick(s, { ...input, steer: rackDeg / (spec.lock * deg) })
    const after = speed(s)
    const heading = s.yaw + beta(s)
    const curvature = (heading - previous) / ((STEP * (before + after)) / 2)
    previous = heading
    if (i % steps(0.05)) continue
    const front = s.wheels[1],
      rear = s.wheels[3]
    rows.push({
      id,
      t: i * STEP,
      kmh: after * 3.6,
      rackDeg: s.steer * deg,
      betaDeg: beta(s) * deg,
      yawDegS: s.rate * deg,
      curvaturePerKm: curvature * 1000,
      radiusM: curvature > 1e-5 ? 1 / curvature : null,
      outerFrontFz: front.load,
      outerRearFz: rear.load,
      outerFrontFy: front.fy,
      outerRearFy: rear.fy,
      outerFrontDemand: front.demand,
      outerRearDemand: rear.demand,
      outerRearFx: rear.fx,
      gas: s.gas,
      tc: s.tc,
      brake: s.brake,
    })
  }
  return rows
}
export function phases() {
  const initial = straight(0, 80)
  const circle = pad(0, 80)
  const limit = approachTurn(108, 1.05, 0).car
  const out = []
  for (const angle of [9.7, 17.8]) {
    out.push(...phase(initial, 'entry-' + angle, angle, { gas: initial.gas }))
    out.push(...phase(circle, 'turn-' + angle, angle, { gas: circle.gas }))
  }
  for (const [id, input] of [
    ['maintain', { gas: circle.gas }],
    ['exit', { gas: 1 }],
    ['oversteer', { gas: 1, tc: false }],
  ])
    out.push(...phase(circle, id, circle.steer * deg, input))
  for (const [id, gas] of [
    ['steady', limit.gas],
    ['lift', 0],
  ])
    out.push(...phase(limit, id, limit.steer * deg, { gas }))
  return out
}
if (import.meta.main) process.stdout.write(csv(phases()))
