// Seven vertical degrees of freedom about the laden static equilibrium.
// Up is positive. Pitch raises the nose and roll raises the left side.
// SI units. Rates are wheel rates, already including motion ratios.
const front = { mass: 38, spring: 42000, bump: 3450, rebound: 5100, bar: 19200, tyre: 248000 }
const rear = { mass: 45, spring: 65000, bump: 4750, rebound: 6900, bar: 6500, tyre: 286000 }
export function verticalCorner(isFront, staticLoad) {
  const rates = isFront ? front : rear
  return {
    staticLoad,
    unloadedRise: staticLoad / rates.tyre,
    load: staticLoad,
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
function sampleRoad(s, w, road, c, d) {
  if (!road) {
    w.road = w.slopeX = w.slopeZ = w.roadSpeed = 0
    return
  }
  const x = s.x + c * w.x + d * w.z,
    z = s.z - d * w.x + c * w.z
  const r = 0.015
  w.road = road(x, z)
  const sx = (road(x + r, z) - road(x - r, z)) / (2 * r)
  const sz = (road(x, z + r) - road(x, z - r)) / (2 * r)
  w.slopeX = c * sx - d * sz
  w.slopeZ = d * sx + c * sz
  w.roadSpeed = w.slopeX * (s.v + s.rate * w.z) + w.slopeZ * (s.u - s.rate * w.x)
}
export function suspension(s, q, spec, dt, road) {
  const { mass, height, wheelbase, frontShare, liftArea } = spec
  const body = sprungMass(mass)
  // Sprung and total centres differ slightly because the four unsprung
  // masses do not follow the static axle split.
  const cg = (-2 * (front.mass * (1 - frontShare) - rear.mass * frontShare) * wheelbase) / body
  const down = q * liftArea
  const pitch = mass * s.ax * height
  const roll = mass * s.ay * height
  const axleLift = (0.36 - frontShare) * wheelbase
  // Part of load transfer acts through the links and roll centres.
  const directPitch = pitch * 0.12
  const directRoll = roll * 0.21
  let up = -down
  let nose = pitch - directPitch - down * (axleLift - cg)
  let left = roll - directRoll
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
      (directRoll * (w.front ? 0.46 : 0.54)) / (2 * w.x)
    // Static spring preload and gravity cancel. A tyre cannot pull the
    // ground, and damping stops when the carcass is completely unloaded.
    const elastic = w.staticLoad + a.tyre * (w.road - w.hub)
    w.load = elastic <= 0 ? 0 : Math.max(0, elastic + 220 * (w.roadSpeed - w.hubSpeed))
    w.hubSpeed += (dt * (w.load - w.staticLoad - reaction - geometric)) / a.mass
    w.hub += dt * w.hubSpeed
  }
  s.heaveSpeed += (dt * up) / body
  s.pitchSpeed += (dt * nose) / 1630
  s.rollSpeed += (dt * left) / 525
  s.heave += dt * s.heaveSpeed
  s.pitch += dt * s.pitchSpeed
  s.roll += dt * s.rollSpeed
}
