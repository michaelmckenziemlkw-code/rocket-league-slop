import { STEP, spec } from './gt3.js'

export function axis(value = 0, exponent = 1.75) {
  const magnitude = Math.max(0, Math.min(1, (Math.abs(value) - 0.075) / 0.925))
  return Math.sign(value) * magnitude ** exponent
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
  const rate = reversing ? 9 : returning ? 7 : keys ? 3.8 : 5.3
  const delta = STEP * rate * limit
  return previous + Math.max(-delta, Math.min(delta, target - previous))
}
