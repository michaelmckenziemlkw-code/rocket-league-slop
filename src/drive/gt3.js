import { suspension, verticalCorner } from './suspension.js'
import { STEP, spec, approach, clip } from './spec.js'
import { drive } from './powertrain.js'
import { contact } from './tyres.js'
import { brakeTorque } from './brakes.js'
export { STEP, spec } from './spec.js'
export { shift, engineTorque, differentialTorque } from './powertrain.js'
export { traction } from './tyres.js'
const { mass, wheelbase: L, frontShare } = spec
const { abs, min, max, sin, cos, atan, atan2, hypot, sign } = Math
const weight = mass * 9.81
const rearArm = L * frontShare
export function createCar() {
  const wheels = []
  for (const front of [true, false]) {
    for (const side of [1, -1]) {
      wheels.push({
        front,
        side,
        x: (side * spec.tracks[front ? 0 : 1]) / 2,
        z: front ? L - rearArm : -rearArm,
        radius: spec.radii[front ? 0 : 1],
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
  s.gas = approach(s.gas, clip(gas, 0, 1), gas > s.gas ? spec.throttleRate : 14)
  s.brake = approach(s.brake, clip(brake, 0, 1), brake > s.brake ? 8 : 13)
  s.steer = approach(s.steer, clip(steer, -1, 1) * spec.lock, 2.65)
  const q = 0.5 * 1.225 * s.u * s.u
  suspension(s, q, spec, STEP, road)
  drive(s, tc, auto, wet)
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
    const braking = brakeTorque(s, w, forward, antiLock, handbrake, wet)
    contact(w, forward, lateral * c - longitudinal * d, w.driveTorque, braking, wet, STEP)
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
