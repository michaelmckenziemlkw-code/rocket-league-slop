import { STEP, spec, clip } from './spec.js'
const { mass, frontShare } = spec
const weight = mass * 9.81
const { sin, abs, atan, atan2, max, min, hypot } = Math
// Peak-normalised Magic Formula with a smooth sliding branch. Both directions
// share one friction budget, including beyond the peak and on locked wheels.
const shape = 1.48
const stiffness = Math.tan(Math.PI / (2 * shape))
function response(x, y) {
  const q = Math.sqrt(x * x + y * y)
  return q < 1e-6 ? shape * stiffness : sin(shape * atan(stiffness * q)) / q
}
export function traction(load, front, wet) {
  const compound = front ? 1.22 : 1.3
  return compound * (1 - 0.327 * wet) * load * clip(1 - 0.095 * (load / 3700 - 1), 0.8, 1.12)
}

// Cornering stiffness grows more slowly than vertical load. The wider
// rear tyres have their own reference load and small-slip stiffness.
function peakAngle(w, capacity, wet) {
  const nominal = (weight * (w.front ? frontShare : 1 - frontShare)) / 2
  const ratio = w.load / nominal
  const slope = (w.front ? 18.5 : 21) * (1 - 0.18 * wet)
  const cornering = (slope * w.load * (1 + 0.21)) / (1 + 0.21 * ratio * ratio)
  return atan(clip((shape * stiffness * capacity) / max(1, cornering), 0.08, 0.32))
}

// Tan(alpha) is the ratio of lateral to longitudinal contact speed.
// Blend the carcass response into isotropic sliding at gross slip. Use
// the candidate slip in the wheel solve, including the first locked step.
function lateralDemand(elastic, sliding, slip) {
  const x = clip((abs(slip) - 0.15) / 0.65, 0, 1)
  return elastic + x * x * (3 - 2 * x) * (sliding - elastic)
}

// Solve the contact impulse and wheel speed together. Explicit slip diverges
// at parking speed. The brake opposes rotation and can hold a locked wheel.
export function contact(w, forward, across, torque, braking, wet) {
  const r = w.radius
  const speed = hypot(forward, 2.1)
  const alpha = atan2(-across, speed)
  const length = (w.front ? 0.32 : 0.36) * clip(w.load / 3800, 0.65, 1.35)
  const relax = 1 - Math.exp((-max(4, speed) * STEP) / length)
  w.angle += relax * (alpha - w.angle)
  const capacity = traction(w.load, w.front, wet)
  w.peakAngle = peakAngle(w, capacity, wet)
  // At gross slip the contact patch slides along its velocity relative
  // to the pavement. With all wheels locked the steering angle should
  // not create a significant change of direction.
  const peak = 0.108 - 0.023 * wet
  const elastic = Math.tan(w.angle) / Math.tan(w.peakAngle)
  const sliding = -across / (speed * peak)
  const delta = STEP / w.inertia
  const free = w.omega + delta * torque
  const stop = braking * delta
  let low = -capacity,
    high = capacity
  // The root is bracketed by the friction limits, even when torque saturates.
  for (let i = 0; i < 17; i++) {
    const force = (low + high) * 0.5
    const trial = free - delta * r * force
    const spin = trial - clip(trial, -stop, stop)
    const slip = (spin * r - forward) / speed
    const k = slip / peak
    const lateral = lateralDemand(elastic, sliding, slip)
    const tire = capacity * response(k, lateral) * k
    if (abs(tire - force) < 0.00001) {
      low = high = force
      break
    }
    if (tire > force) low = force
    else high = force
  }
  w.fx = (low + high) * 0.5
  const spin = free - delta * r * w.fx
  w.omega = spin - clip(spin, -stop, stop)
  w.slip = (r * w.omega - forward) / speed
  const lateral = lateralDemand(elastic, sliding, w.slip)
  w.fy = capacity * response(w.slip / peak, lateral) * lateral
  w.demand = hypot(lateral, w.slip / peak)
  w.usage = capacity > 0 ? min(1, hypot(w.fx, w.fy) / capacity) : 0
  w.spin = (w.spin + w.omega * STEP) % (2 * Math.PI)
}
// Estimate drive torque left after taking the cornering demand out of
// the friction circle. Using actual Fy alone would free up more torque
// whenever a spinning tyre loses its side force.
export function driveReserve(w, wet) {
  const y = min(1, abs(Math.tan(w.angle)) / Math.tan(w.peakAngle))
  const demand = y * response(0, y)
  return traction(w.load, w.front, wet) * Math.sqrt(1 - 0.97 * demand * demand)
}
