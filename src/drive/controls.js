import { STEP, spec } from './spec.js'

export function axis(value = 0, exponent = 1.75) {
  const magnitude = Math.max(0, Math.min(1, (Math.abs(value) - 0.075) / 0.925))
  return Math.sign(value) * (0.08 * magnitude + 0.92 * magnitude ** exponent)
}

// Translate short-travel devices to a steering rack request. At high speed
// less lock is useful: geometric lock for a fast corner plus tyre slip.
// Only longitudinal speed is used. No feedback from yaw, road or grip.
export function steering(previous, keys, stick, speed, direct = false) {
  const limit = direct
    ? 1
    : Math.min(1, (Math.atan((spec.wheelbase * 11.4) / (speed * speed + 42)) + 0.072) / spec.lock)
  const target = keys ? keys * limit : limit * axis(stick, direct ? 1.75 : 1.55)
  const reversing = previous * target < 0
  const returning = Math.abs(target) < Math.abs(previous)
  const rate = reversing ? 10 : returning ? 7 : keys ? 4.1 : 5.3
  // Full stick travel can demand a quick change of direction. Keep
  // fine movements and keyboard slew unchanged.
  const fast =
    keys || direct || (returning && !reversing)
      ? 0
      : Math.max(0, Math.min(1, (Math.abs(stick) - 0.75) / 0.25)) ** 2
  const delta = STEP * rate * (limit + fast * (1 - limit))
  return previous + Math.max(-delta, Math.min(delta, target - previous))
}

// A small linear component around centre keeps the first few degrees
// usable. Trigger dead bands are independent from stick drift.
export function pedal(raw, brake = false) {
  const x = Math.max(0, Math.min(1, (raw - 0.025) / 0.965))
  const blend = brake ? 0.46 : 0.28
  return x * (1 - blend * (1 - x))
}
