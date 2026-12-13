import { suspension, verticalCorner } from './suspension.js'
// SI throughout, +Z forwards, +X left, positive yaw is a left turn.
// The rear axle is behind the centre of mass by 39% of the wheelbase.
export const STEP = 1 / 240
export const spec = {
  mass: 1360 + 75,
  wheelbase: 2.397,
  lock: 0.565,
  frontShare: 0.39,
  height: 0.475,
  yawInertia: 1990,
  ratios: [0, 3.82, 2.26, 1.64, 1.29, 1.06, 0.92],
  finalDrive: 3.44,
  redline: 8500,
  dragArea: 0.74,
  liftArea: 0.416,
}
const { mass, wheelbase: L, frontShare } = spec
const { abs, min, max, sin, cos, atan, atan2, hypot, sign } = Math
const clip = (x, l, h) => Math.max(l, Math.min(x, h))
const approach = (x, target, rate) => x + clip(target - x, -rate * STEP, rate * STEP)
const weight = mass * 9.81
const rearArm = L * frontShare
const radii = [0.344, 0.355]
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

export function createCar() {
  const wheels = []
  for (const front of [true, false]) {
    for (const side of [1, -1]) {
      wheels.push({
        front,
        side,
        x: side * 0.795,
        z: front ? L - rearArm : -rearArm,
        radius: radii[front ? 0 : 1],
        inertia: front ? 1.55 : 2.1,
        ...verticalCorner(front, (weight * (front ? frontShare : 1 - frontShare)) / 2),
        spin: 0,
        omega: 0,
        steer: 0,
        slip: 0,
        angle: 0,
        peakAngle: 0.14,
        fx: 0,
        fy: 0,
        usage: 0,
        demand: 0,
        pressure: 1,
      })
    }
  }
  return {
    wheels,
    x: 0,
    z: 0,
    yaw: 0,
    u: 0,
    v: 0,
    rate: 0,
    ax: 0,
    ay: 0,
    heave: 0,
    heaveSpeed: 0,
    pitch: 0,
    roll: 0,
    pitchSpeed: 0,
    rollSpeed: 0,
    rpm: 1050,
    gear: 1,
    shiftTime: 0,
    steer: 0,
    gas: 0,
    brake: 0,
    axleTorque: 0,
    diffTorque: 0,
    tc: 0,
    abs: false,
    distance: 0,
  }
}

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
function contact(w, forward, across, torque, braking, wet) {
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
function gearRatio(gear) {
  return (gear < 0 ? -3.42 : spec.ratios[gear]) * spec.finalDrive
}
export function shift(s, gear) {
  if (gear === 0 || gear > 6 || gear < -1 || s.shiftTime > 0 || gear === s.gear) return
  if (sign(s.gear) !== sign(gear) && hypot(s.u, s.v) > 0.35) return
  if (abs((s.u * gearRatio(gear) * rpmFactor) / 0.355) > spec.redline) return
  s.gear = gear
  s.shiftTime = 0.21
}
// Estimate drive torque left after taking the cornering demand out of
// the friction circle. Using actual Fy alone would free up more torque
// whenever a spinning tyre loses its side force.
function driveReserve(w, wet) {
  const y = min(1, abs(Math.tan(w.angle)) / Math.tan(w.peakAngle))
  const demand = y * response(0, y)
  return traction(w.load, false, wet) * Math.sqrt(1 - 0.97 * demand * demand)
}
function drive(s, tc, auto, wet) {
  const left = s.wheels[2],
    right = s.wheels[3]
  const rpm = (left.omega + right.omega) * 0.5 * gearRatio(s.gear) * rpmFactor
  const excess = max(left.slip * sign(s.gear), right.slip * sign(s.gear))
  // Estimate the available torque from the current rear loads and correct
  // with measured slip. Feedback alone hunts while the clutch is taking up.
  const available = (driveReserve(left, wet) + driveReserve(right, wet)) * left.radius
  const requested = s.gas * engineTorque(s.rpm) * abs(gearRatio(s.gear)) * efficiency
  const rotatingMass =
    (2 * left.inertia + inertia * gearRatio(s.gear) ** 2) / (left.radius ** 2 * mass)
  const feed = 1 - (available * (1 + rotatingMass * clip(rpm / 4000, 0, 1))) / max(1, requested)
  const cut =
    tc && s.gas > 0 ? clip(max(0, feed) + max(0, excess - (0.086 - 0.015 * wet)) * 3, 0, 0.98) : 0
  s.tc = approach(s.tc, cut, cut > s.tc ? 29 : 7)
  if (auto && s.gear > 0) {
    if (max(s.rpm, rpm) > 8350 && excess < 0.15) shift(s, s.gear + 1)
    else if (rpm < 2420 && s.gear > 1) shift(s, s.gear - 1)
  }
  s.shiftTime = max(0, s.shiftTime - STEP)
  // The clutch transfers equal and opposite angular impulses to the crank
  // and driven wheels. Limit the impulse by clutch pressure during launches
  // and gear changes. The driver assist opens it at idle to prevent a stall.
  const ratio = gearRatio(s.gear)
  const engagement = clip(1 - s.shiftTime / 0.08, 0, 1)
  const throttle = s.gas * (1 - s.tc) * engagement
  const engineBrake = clip((s.rpm - 1050) / 900, 0, 1) * (15 + 0.0055 * s.rpm)
  const power = s.rpm >= spec.redline ? 0 : throttle * engineTorque(s.rpm)
  const crank = s.rpm / rpmFactor + (STEP * (power - (1 - throttle) * engineBrake)) / inertia
  const axle = (left.omega + right.omega) * 0.5
  const sync =
    (crank - axle * ratio) / (1 / inertia + (efficiency * ratio * ratio) / (2 * left.inertia))
  const pressure = engagement * clip((max(s.rpm, rpm) - 1060 - 2550 * s.gas) / 820, 0, 1)
  const impulse = clip(sync, -STEP * 610 * pressure, STEP * 610 * pressure)
  s.rpm = max(1050, (crank - impulse / inertia) * rpmFactor)
  return (impulse * ratio * efficiency) / STEP
}

// Equal and opposite torques resist the rear wheel speed difference.
// Ramp up coast locking over 120 Nm of back torque, avoiding a step
// as the clutch opens or the driver picks up the throttle.
export function differentialTorque(driveTorque, deltaOmega) {
  const coast = clip(-driveTorque / 120, 0, 1)
  const lock = abs(driveTorque) * (0.14 + 0.08 * coast) + 32
  return clip(deltaOmega * (16 + 26 * coast), -lock, lock)
}

export function tick(s, input, road) {
  const {
    gas = 0,
    brake = 0,
    steer = 0,
    handbrake = false,
    abs: antiLock = true,
    tc = true,
    auto = true,
    wet = 0,
  } = input
  s.gas = approach(s.gas, clip(gas, 0, 1), gas > s.gas ? 6 : 14)
  s.brake = approach(s.brake, clip(brake, 0, 1), brake > s.brake ? 8 : 13)
  s.steer = approach(s.steer, clip(steer, -1, 1) * spec.lock, 2.65)
  const q = 0.5 * 1.225 * s.u * s.u
  suspension(s, q, spec, STEP, road)
  const axleTorque = drive(s, tc, auto, wet)
  const diff = differentialTorque(axleTorque * sign(s.gear), s.wheels[2].omega - s.wheels[3].omega)
  s.axleTorque = axleTorque
  s.diffTorque = diff
  let fx = 0,
    fz = 0,
    moment = 0
  s.abs = false
  const tangent = Math.tan(s.steer)
  for (const w of s.wheels) {
    w.steer = w.front ? atan(tangent / (1 - (w.x * tangent) / L)) : 0
    const c = cos(w.steer),
      d = sin(w.steer)
    const longitudinal = s.u - s.rate * w.x,
      lateral = s.v + s.rate * w.z
    const forward = longitudinal * c + lateral * d
    const slip = -w.slip * sign(forward)
    const release = antiLock && abs(forward) > 2 && s.brake > 0 && !(handbrake && !w.front)
    if (release) {
      if (slip > 0.118 - 0.022 * wet) w.pressure = max(0, w.pressure - STEP * 17)
      else if (slip < 0.084 - 0.018 * wet) w.pressure = min(1, w.pressure + STEP * 5)
      if (w.pressure < 0.999) s.abs = true
    } else w.pressure = 1
    const pedal = s.brake * (w.front ? 2670 : 1550) * w.pressure
    const torque = w.front ? 0 : axleTorque * 0.5 - w.side * diff
    contact(
      w,
      forward,
      lateral * c - longitudinal * d,
      torque,
      pedal + (handbrake && !w.front ? 3050 : 0),
      wet,
    )
    const x = w.fy * c + w.fx * d - w.load * w.slopeX,
      z = w.fx * c - w.fy * d - w.load * w.slopeZ
    fx += x
    fz += z
    // Self-aligning moment from the offset of lateral force behind
    // the wheel centre. Pneumatic trail decays near saturation.
    const trail = 0.04 * clip(1 - w.demand, 0, 1)
    moment += x * w.z - z * w.x - trail * w.fy
  }
  // Drag is applied near the mass centre. Rolling resistance tends to zero
  // continuously so that coasting to a stop never kicks the car into reverse.
  const normal = s.wheels.reduce((sum, w) => sum + w.load, 0)
  fz -= Math.min(weight, normal) * (0.013 + 0.004 * wet) * Math.tanh(s.u * 1.7)
  s.ax = fz / mass
  s.ay = fx / mass
  s.rate += (moment * STEP) / spec.yawInertia
  const turn = STEP * s.rate
  const u = s.u + (STEP * (fz - sign(s.u) * q * spec.dragArea)) / mass,
    v = s.v + STEP * s.ay
  s.u = u * cos(turn) + v * sin(turn)
  s.v = v * cos(turn) - u * sin(turn)
  if (s.gas === 0 && abs(s.u) < 0.025 && abs(s.v) < 0.02 && abs(s.rate) < 0.018) {
    s.u = s.v = s.rate = 0
    for (const w of s.wheels) if (w.load > 0) w.omega = w.slip = w.angle = w.demand = w.usage = 0
  }
  s.yaw += turn
  s.x += (s.u * sin(s.yaw) + s.v * cos(s.yaw)) * STEP
  s.z += (s.u * cos(s.yaw) - s.v * sin(s.yaw)) * STEP
  s.distance += hypot(s.u, s.v) * STEP
}
