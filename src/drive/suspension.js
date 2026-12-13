import { sampleRoad, patchVelocity } from './surface.js'
export { projectContact } from './surface.js'

// Seven vertical degrees of freedom about the laden static equilibrium.
// Up is positive. Pitch raises the nose and roll raises the left side.
// SI units. Rates are wheel rates, already including motion ratios.
const front = { mass: 38, spring: 42000, bump: 3450, rebound: 5100, bar: 19800, tyre: 248000 }
const rear = { mass: 45, spring: 65000, bump: 4750, rebound: 6900, bar: 5900, tyre: 286000 }
// Estimated axle maps. Camber in degrees, camber gain and toe-in change
// per metre of bump, compliance per kN of extra normal load, RC in metres.
const rad = Math.PI / 180
const strut = { camber: -1.35, gain: -12, toe: -0.8, flex: 0.08, rc: 0.08 }
const multilink = { camber: -1.65, gain: -20, toe: 1.2, flex: 0.06, rc: 0.06 }
const caster = 7 * rad

export function verticalCorner(isFront, staticLoad) {
  const rates = isFront ? front : rear
  return {
    staticLoad,
    unloadedRise: staticLoad / rates.tyre,
    load: staticLoad,
    compression: staticLoad / rates.tyre,
    surfaceGrip: 1,
    normalY: 1,
    heading: 0,
    inclination: 0,
    camber: 0,
    toe: 0,
    forceX: 0,
    forceY: staticLoad,
    forceZ: 0,
    forward: 0,
    across: 0,
    unsprung: rates.mass,
    hub: 0,
    hubSpeed: 0,
    travel: 0,
    road: 0,
    slopeX: 0,
    slopeZ: 0,
    roadSpeed: 0,
    springForce: 0,
  }
}
export function sprungMass(mass) {
  return mass - 2 * (front.mass + rear.mass)
}
function spring(rate, travel, speed) {
  // High piston velocity opens a bypass, keeping a sharp kerb from being
  // transmitted as an unbounded impulse to the chassis.
  const damper = speed >= 0 ? rate.bump : rate.rebound
  const viscous = damper * (0.43 * speed + 0.57 * 0.28 * Math.tanh(speed / 0.28))
  const stop = Math.max(0, travel - 0.052)
  const droop = Math.max(0, -travel - 0.068)
  return rate.spring * travel + viscous + 3000000 * stop * stop - 2400000 * droop * droop
}
// Front steering linkage and alignment are distinct measurements.
// Positive camber here means the top tilts left in the wheel frame,
// including the sign reversal between left and right suspension.
export function geometry(s, w, rack, spec) {
  const axis = w.front ? strut : multilink
  const tangent = Math.tan(rack)
  w.steer = w.front ? Math.atan(tangent / (1 - (w.x * tangent) / spec.wheelbase)) : 0
  w.toe = -w.side * rad * axis.toe * w.travel
  w.heading = w.steer + w.toe
  const c = Math.cos(w.heading),
    d = Math.sin(w.heading)
  const deflection = axis.flex * (w.load - w.staticLoad) * 0.001
  const gain = w.side * rad * (axis.camber + axis.gain * w.travel + deflection)
  const tilt = Math.atan(s.pitch * d - s.roll * c)
  const steerCamber = w.front ? Math.asin(Math.sin(caster) * Math.sin(w.steer)) : 0
  w.inclination = tilt + gain + steerCamber
  w.camber = w.inclination + Math.atan(w.slopeX * c - w.slopeZ * d)
  patchVelocity(s, w, c, d)
}

function sprungOffset({ mass, frontShare, wheelbase }) {
  // The unsprung masses do not follow the static axle split.
  return (
    (-2 * (front.mass * (1 - frontShare) - rear.mass * frontShare) * wheelbase) / sprungMass(mass)
  )
}

// Fit the chassis to the four contacts at spawn. Keep a coherent initial
// vertical speed if the caller starts in motion on a grade.
export function settle(s, road, spec) {
  const c = Math.cos(s.yaw),
    d = Math.sin(s.yaw)
  const [fl, fr, rl, rr] = s.wheels
  for (const w of s.wheels) {
    sampleRoad(s, w, road, c, d)
    w.hub = w.road
    w.hubSpeed = w.roadSpeed
  }
  const a = (fl.hub + fr.hub) * 0.5
  const b = (rl.hub + rr.hub) * 0.5
  s.roll = ((fl.hub - fr.hub) / fl.x + (rl.hub - rr.hub) / rl.x) * 0.25
  s.pitch = (a - b) / spec.wheelbase
  s.heave = b + (sprungOffset(spec) - rl.z) * s.pitch
  const frontSpeed = (fl.hubSpeed + fr.hubSpeed) * 0.5
  const rearSpeed = (rl.hubSpeed + rr.hubSpeed) * 0.5
  s.pitchSpeed = (frontSpeed - rearSpeed) / spec.wheelbase
  s.rollSpeed = ((fl.hubSpeed - fr.hubSpeed) / fl.x + (rl.hubSpeed - rr.hubSpeed) / rl.x) * 0.25
  s.heaveSpeed = rearSpeed + (sprungOffset(spec) - rl.z) * s.pitchSpeed
  for (const w of s.wheels) geometry(s, w, s.steer, spec)
}

// Only tangential forces at the road create load transfer. Unroll the
// previous step's horizontal forces back into the plane of the road.
// This retains rolling resistance and excludes gravity on a slope.
function transfer(s, spec) {
  const { mass, height } = spec
  let longitudinal = mass * s.ax,
    lateral = mass * s.ay,
    frontForce = 0
  for (const w of s.wheels) {
    const c = Math.cos(w.heading),
      d = Math.sin(w.heading)
    const side = w.fy * c + w.fx * d
    longitudinal += w.fx * c - w.fy * d - w.forceZ
    lateral += side - w.forceX
    if (w.front) frontForce += side
  }
  // An axle's lateral force acts on both its unsprung mass at hub height
  // and its sprung mass through the roll centre. Springs take the rest.
  const ay = lateral / mass
  const frontRoll = frontForce * strut.rc + 2 * front.mass * ay * (s.wheels[0].radius - strut.rc)
  const rearRoll =
    (lateral - frontForce) * multilink.rc + 2 * rear.mass * ay * (s.wheels[2].radius - multilink.rc)
  const pitch = longitudinal * height
  const directPitch = pitch * (longitudinal < 0 ? 0.12 : 0.16)
  return { pitch, roll: lateral * height, directPitch, frontRoll, rearRoll }
}

export function suspension(s, q, spec, dt, road) {
  const { mass, wheelbase, frontShare, liftArea } = spec
  const body = sprungMass(mass)
  const cg = sprungOffset(spec)
  const down = q * liftArea
  const axleLift = (spec.aeroFront - frontShare) * wheelbase
  const { pitch, roll, directPitch, frontRoll, rearRoll } = transfer(s, spec)
  let up = -down
  let nose = pitch - directPitch - down * (axleLift - cg)
  let left = roll - frontRoll - rearRoll
  const c = Math.cos(s.yaw),
    d = Math.sin(s.yaw)
  for (const w of s.wheels) {
    sampleRoad(s, w, road, c, d)
    const z = w.z - cg
    const gap = w.hub - (s.heave + s.pitch * z + s.roll * w.x)
    const speed = w.hubSpeed - (s.heaveSpeed + s.pitchSpeed * z + s.rollSpeed * w.x)
    w.travel = gap
    w.springForce = spring(w.front ? front : rear, gap, speed)
  }
  for (let i = 0; i < 4; i++) {
    const w = s.wheels[i],
      a = w.front ? front : rear
    // Equal and opposite bar forces, zero for parallel wheel motion.
    const reaction = w.springForce + a.bar * (w.travel - s.wheels[i ^ 1].travel)
    up += reaction
    nose += reaction * (w.z - cg)
    left += reaction * w.x
    const geometric =
      ((w.front ? -1 : 1) * directPitch) / (2 * wheelbase) -
      (w.front ? frontRoll : rearRoll) / (2 * w.x)
    // Static spring preload and gravity cancel. A tyre cannot pull the
    // ground, and damping stops when the carcass is completely unloaded.
    w.compression = Math.max(0, w.unloadedRise + (w.road - w.hub) * w.normalY)
    // Calibrate tangent stiffness around the loaded ride height. This
    // monotone law keeps zero force at separation and preload at rest.
    const strain = (w.compression - w.unloadedRise) / (w.compression + w.unloadedRise)
    const elastic = a.tyre * w.compression * (1 + 2 * strain * ((w.radialScale ?? 1) - 1))
    const damping = 220 * (w.roadSpeed - w.hubSpeed) * w.normalY
    w.load = w.compression === 0 ? 0 : Math.max(0, elastic + damping)
    const vertical = w.load * w.normalY - w.staticLoad - reaction - geometric
    w.hubSpeed += (dt * vertical) / a.mass
    w.hub += dt * w.hubSpeed
  }
  s.heaveSpeed += (dt * up) / body
  s.pitchSpeed += (dt * nose) / 1630
  s.rollSpeed += (dt * left) / 525
  s.heave += dt * s.heaveSpeed
  s.pitch += dt * s.pitchSpeed
  s.roll += dt * s.rollSpeed
}
