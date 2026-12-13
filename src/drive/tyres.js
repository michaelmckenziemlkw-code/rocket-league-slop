import { gripFactor, thermalState, updateHeat } from './tyre-heat.js'

const { abs, sin, atan, tan, min, max, sqrt, hypot, exp } = Math
const clip = (x, low, high) => max(low, min(x, high))

// Engineering estimates for a warm, track-oriented road compound.
// Other compounds can supply the same parameters to tyreState.
export const cup = Object.freeze({
  frontMu: 1.22,
  rearMu: 1.3,
  wetLoss: 0.327,
  longitudinalRatio: 0.993,
  slipPeak: 0.108,
  wetSlipPeak: 0.085,
  warm: 52,
  hot: 90,
  coldScale: 52,
  hotScale: 47,
})

export function tyreState(front, compound = cup) {
  return {
    ...thermalState(front),
    compound,
    surfaceGrip: 1,
    camber: 0,
    angle: 0,
    peakAngle: 0.14,
    slip: 0,
    relaxedSlip: 0,
    patchLength: 0,
    relaxationLength: 0,
    deflection: 0,
    corneringStiffness: 0,
    trail: 0,
    aligningMoment: 0,
    limitX: 0,
    limitY: 0,
    fx: 0,
    fy: 0,
    usage: 0,
    demand: 0,
  }
}

export function traction(load, front, wet, compound = cup) {
  const mu = front ? compound.frontMu : compound.rearMu
  const loadFactor = clip(1 - 0.095 * (load / 3700 - 1), 0.8, 1.12)
  return load * mu * (1 - compound.wetLoss * wet) * loadFactor
}

function capacity(w, wet) {
  return traction(w.load, w.front, wet, w.compound) * w.surfaceGrip * gripFactor(w)
}

// Peak-normalised MF (E=0). The derivative at q=0 fixes the scale of
// the small-slip branch, while q=1 always denotes peak combined force.
const shape = 1.48
const stiffness = tan(Math.PI / (2 * shape))
const slope = shape * stiffness
function response(x, y) {
  const q = sqrt(x * x + y * y)
  return q < 1e-6 ? slope : sin(shape * atan(stiffness * q)) / q
}

export function peakSlip(w, wet) {
  const c = w.compound
  return c.slipPeak + wet * (c.wetSlipPeak - c.slipPeak)
}

export function driveReserve(w, wet) {
  const demand = min(1, abs(tan(w.angle)) / tan(w.peakAngle))
  const y = demand * response(0, demand)
  return capacity(w, wet) * w.compound.longitudinalRatio * sqrt(1 - 0.97 * y * y)
}

// First-order carcass transient in distance. The effective angle includes
// camber thrust; suppress it at rest and during gross sliding (below).
function lateral(w, across, forward, speed, wet, dt) {
  const loadRatio = w.load / w.staticLoad
  const pressure = clip(w.pressureBar / w.targetBar, 0.6, 1.5)
  const lateralRate = (w.front ? 18.5 : 21) * (1 - 0.18 * wet)
  const carcass = 0.75 + 0.25 * sqrt(pressure)
  w.corneringStiffness = (lateralRate * w.load * 1.21 * carcass) / (1 + 0.21 * loadRatio * loadRatio)
  const peak = clip((slope * w.limitY) / max(1, w.corneringStiffness), 0.08, 0.32)
  w.peakAngle = atan(peak)

  const length = ((w.front ? 0.32 : 0.36) * clip(w.load / 3800, 0.65, 1.35)) / sqrt(pressure)
  w.relaxationLength = length
  const camber = (0.06 * w.camber * abs(forward)) / speed
  const target = atan(-across / speed + camber)
  w.angle += (1 - exp((-max(4, speed) * dt) / length)) * (target - w.angle)
  return tan(w.angle) / peak
}

// As the footprint slides, transition from anisotropic adhesion to
// isotropic kinetic friction opposite the actual relative velocity.
// Use the trial wheel speed on every iteration, including the first lock.
function sliding(slip) {
  const x = clip((abs(slip) - 0.15) / 0.65, 0, 1)
  return x * x * (3 - 2 * x)
}

export function contact(w, forward, across, torque, braking, wet, dt) {
  const r = w.radius
  const speed = hypot(forward, 2.1)
  const peak = peakSlip(w, wet)
  const dy = capacity(w, wet)
  const dx = dy * w.compound.longitudinalRatio
  w.limitY = dy
  const elastic = lateral(w, across, forward, speed, wet, dt)
  const slide = -across / (speed * peak)
  const gain = 1 - exp((-max(8, speed) * dt) / 0.07)
  const delta = dt / w.inertia
  const free = w.omega + delta * torque
  const stop = braking * delta
  // Bracket wheel torque balance by the larger ellipse radius. This
  // implicit solve also bounds the brake impulse at low speed.
  let high = max(dx, dy),
    low = -high
  for (let i = 0; i < 17 && high > low; i++) {
    const force = (low + high) * 0.5
    const trial = free - delta * r * force
    const spin = trial - clip(trial, -stop, stop)
    const slip = (spin * r - forward) / speed
    const blend = sliding(slip)
    const k = (slip + (w.relaxedSlip - slip) * (1 - gain) * (1 - blend)) / peak
    const y = elastic + blend * (slide - elastic)
    const tyre = (dx + blend * (dy - dx)) * response(k, y) * k
    if (abs(tyre - force) < 0.00001) {
      low = high = force
      break
    }
    if (tyre > force) low = force
    else high = force
  }
  w.fx = (low + high) * 0.5
  const spin = free - delta * r * w.fx
  w.omega = spin - clip(spin, -stop, stop)
  w.spin = (w.spin + w.omega * dt) % (2 * Math.PI)
  w.slip = (r * w.omega - forward) / speed
  if (dy === 0) {
    w.fy = w.usage = w.demand = w.limitX = w.trail = w.aligningMoment = 0
    w.patchLength = w.deflection = w.angle = w.relaxedSlip = 0
    updateHeat(w, forward, across, wet, dt)
    return
  }
  const blend = sliding(w.slip)
  w.relaxedSlip = w.slip + (w.relaxedSlip - w.slip) * (1 - gain) * (1 - blend)
  const k = w.relaxedSlip / peak
  const y = elastic + blend * (slide - elastic)
  w.limitX = dx + blend * (dy - dx)
  w.fy = dy * response(k, y) * y
  w.demand = hypot(k, y)
  w.usage = min(1, hypot(w.fx / w.limitX, w.fy / dy))

  // Chord approximation from tyre compression. With linear shear in a
  // uniform brush, the force acts one sixth of the patch length aft.
  const crush = clip(w.compression ?? w.unloadedRise * (w.load / w.staticLoad), 0, r)
  const inflation = clip(w.targetBar / w.pressureBar, 0.67, 1.67)
  w.patchLength = 2 * sqrt((2 * r - crush) * crush * inflation)
  w.deflection = (w.fy * w.relaxationLength) / max(w.corneringStiffness, 1)
  w.trail = (w.patchLength / 6) * max(0, 1 - w.demand)
  w.aligningMoment = (-w.trail * w.fy * forward) / speed
  updateHeat(w, forward, across, wet, dt)
}
