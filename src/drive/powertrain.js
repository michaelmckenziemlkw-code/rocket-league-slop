import { STEP, spec, clip, approach } from './spec.js'
import { driveReserve } from './tyres.js'

const { abs, sign, hypot, max, min } = Math
const inertia = 0.155,
  efficiency = 0.907
const rpmFactor = 30 / Math.PI
const curve = [
  [0, 150],
  [1200, 239],
  [2500, 316],
  [3900, 386],
  [5000, 432],
  [5750, 460],
  [6800, 450],
  [7600, 442],
  [8250, 426],
  [8600, 367],
]
export function engineTorque(rpm) {
  for (let i = 1; i < curve.length; i++) {
    const [b, t] = curve[i]
    if (rpm <= b) {
      const [a, start] = curve[i - 1]
      return start + ((t - start) * (rpm - a)) / (b - a)
    }
  }
  return 0
}

function gearRatio(gear) {
  return (gear < 0 ? -spec.reverse : spec.ratios[gear]) * spec.finalDrive
}
export function shift(s, gear) {
  if (
    !Number.isInteger(gear) ||
    gear === 0 ||
    gear > 6 ||
    gear < -1 ||
    s.shiftTime > 0 ||
    gear === s.gear
  )
    return
  if (sign(s.gear) !== sign(gear) && hypot(s.u, s.v) > 0.35) return
  if (abs((s.u * gearRatio(gear) * rpmFactor) / spec.radii[1]) > spec.redline) return
  s.gear = gear
  s.shiftTime = 0.21
}

// Regularised plate friction, with the preload independent of the ramps.
// The synchronising impulse must never reverse relative shaft rotation.
export function differentialTorque(torque, deltaOmega, inertia = 2.1) {
  const capacity = 32 + abs(torque) * (torque >= 0 ? 0.14 : 0.22)
  const lock = capacity * Math.tanh(deltaOmega / 1.65)
  const stop = (abs(deltaOmega) * inertia * 0.5) / STEP
  return clip(lock, -stop, stop)
}

// Torque fraction at the front carrier, not the static axle load.
// Ideal fixed split, independent cross-axle plate packs. The actual Porsche
// only has the rear pack. Keep each axle work-conjugate to its carrier speed.
export function distribute(s, torque, frontShare) {
  for (let i = 0; i < 4; i += 2) {
    const l = s.wheels[i],
      r = s.wheels[i + 1]
    const fraction = i === 0 ? frontShare : 1 - frontShare
    const input = torque * fraction
    const diff =
      fraction === 0 ? 0 : differentialTorque(input * sign(s.gear), l.omega - r.omega, l.inertia)
    l.driveTorque = input * 0.5 - diff
    r.driveTorque = input * 0.5 + diff
    if (i === 2) s.diffTorque = diff
  }
  s.axleTorque = torque
}

export function drive(s, tc, auto, wet) {
  let axle = 0,
    inverseMass = 0,
    available = Infinity,
    excess = 0
  for (let i = 0; i < 4; i += 2) {
    const fraction = i === 0 ? spec.driveFront : 1 - spec.driveFront
    if (!fraction) continue
    const l = s.wheels[i],
      r = s.wheels[i + 1]
    axle += (l.omega + r.omega) * 0.5 * fraction
    inverseMass += fraction ** 2 / (2 * l.inertia)
    excess = max(excess, l.slip * sign(s.gear), r.slip * sign(s.gear))
    available = min(
      available,
      ((driveReserve(l, wet) + driveReserve(r, wet)) * l.radius) / fraction,
    )
  }
  const ratioBefore = gearRatio(s.gear)
  const rpm = axle * ratioBefore * rpmFactor
  const requested = s.gas * engineTorque(s.rpm) * abs(ratioBefore) * efficiency
  const radius = spec.radii[0] * spec.driveFront + spec.radii[1] * (1 - spec.driveFront)
  const rotatingMass = (1 / inverseMass + inertia * ratioBefore ** 2) / (radius ** 2 * spec.mass)
  const feed = 1 - (available * (1 + rotatingMass * clip(rpm / 4000, 0, 1))) / max(1, requested)
  const cut = clip(max(0, feed) + max(0, excess - (0.086 - 0.015 * wet)) * 3, 0, 0.98)
  s.tc = tc ? approach(s.tc, s.gas > 0 ? cut : 0, cut > s.tc ? 29 : 7) : 0
  if (auto && s.gear > 0) {
    if (max(s.rpm, rpm) > 8350 && excess < 0.15) shift(s, s.gear + 1)
    else if (rpm < 2420 && s.gear > 1) shift(s, s.gear - 1)
  }
  s.shiftTime = max(0, s.shiftTime - STEP)
  const ratio = gearRatio(s.gear)
  const engagement = clip(1 - s.shiftTime / 0.08, 0, 1)
  const throttle = s.gas * (1 - s.tc) * engagement
  const drag = clip((s.rpm - 1050) / 900, 0, 1) * (10.5 + 0.0038 * s.rpm)
  const power = s.rpm >= spec.redline ? 0 : throttle * engineTorque(s.rpm)
  const crank = s.rpm / rpmFactor + (STEP * (power - (1 - throttle) * drag)) / inertia
  const relative = crank - axle * ratio
  // Dissipate gear losses also when the wheels are driving the crank.
  const transfer = relative >= 0 ? efficiency : 1 / efficiency
  const sync = relative / (1 / inertia + transfer * ratio ** 2 * inverseMass)
  const pressure = engagement * clip((max(s.rpm, rpm) - 1060 - 2550 * s.gas) / 820, 0, 1)
  const impulse = clip(sync, -STEP * 610 * pressure, STEP * 610 * pressure)
  s.clutch = pressure
  s.clutchTorque = impulse / STEP
  s.rpm = max(1050, (crank - impulse / inertia) * rpmFactor)
  distribute(s, s.clutchTorque * ratio * transfer, spec.driveFront)
}
