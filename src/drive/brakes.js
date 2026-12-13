import { peakSlip } from './tyres.js'
import { STEP, clip } from './spec.js'

// Per-wheel hydraulic modulation. Keep requested force separate from ABS
// duty, so that a pedal release always has priority over pressure build-up.
export function brakeTorque(s, w, forward, antiLock, handbrake, wet) {
  const slip = -w.slip * Math.sign(forward)
  const hand = handbrake && !w.front
  const enabled = antiLock && Math.abs(forward) > 2 && s.brake > 0 && !hand
  if (enabled) {
    const peak = peakSlip(w, wet)
    const change = slip > peak * 1.1 ? -17 : slip < peak * 0.78 ? 5 : 0
    w.pressure = clip(w.pressure + STEP * change, 0, 1)
    if (w.pressure < 0.999) s.abs = true
  } else w.pressure = 1
  // 64% nominal front force share, per wheel torque in N m.
  w.brakeTorque = s.brake * (w.front ? 2550 : 1470) * w.pressure + (hand ? 3050 : 0)
  return w.brakeTorque
}
