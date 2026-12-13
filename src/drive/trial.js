import { spaHeight } from './spa.js'
import { sectorStep } from './sector.js'
import { roadHeight } from './profiles.js'
import { createCar, tick, STEP } from './gt3.js'

export const gates = Array.from({ length: 8 }, (_, i) => ({
  x: i % 2 ? -2.65 : 2.65,
  z: -235 + i * 42,
}))
export const finish = 82,
  halfGate = 2.4,
  rear = -337,
  end = 156
export const padRadius = 98
export const onPad = (mode) => mode === 'pad' || mode === 'bumps'
export const modes = ['spa', 'pad', 'bumps', 'brake', 'slalom']
export const offset = 0.275
const target = 100 / 3.6
export function newTrial(mode = 'brake') {
  const car = createCar()
  if (mode === 'spa') car.z = -9
  else if (mode === 'pad') car.x = -50
  else if (mode === 'bumps') car.z = -76
  else car.z = -308
  return {
    car,
    mode,
    station: car.z + 6,
    lateral: 0,
    grade: 0,
    invalid: false,
    time: 0,
    started: false,
    slow: false,
    maxTravel: 0,
    airTime: 0,
    peakLoad: mode === 'bumps' ? Math.max(...car.wheels.map((w) => w.load)) : 0,
    gate: 0,
    misses: 0,
    result: null,
    acceleration: null,
    brakingAt: null,
    impact: false,
  }
}
export function stepTrial(t, input) {
  if (t.impact || (t.result !== null && t.mode === 'brake')) return
  const s = t.car,
    oldZ = s.z,
    oldX = s.x,
    oldSpeed = Math.hypot(s.u, s.v),
    distance = s.distance
  if (input.gas > 0) t.started = true
  const bumps = t.mode === 'bumps'
  tick(s, input, bumps ? roadHeight : t.mode === 'spa' ? spaHeight : null)
  if (bumps) {
    if (s.wheels.some((w) => w.load === 0)) t.airTime += STEP
    for (const w of s.wheels) {
      t.maxTravel = Math.max(t.maxTravel, w.travel)
      t.peakLoad = Math.max(t.peakLoad, w.load)
    }
  }
  if (!onPad(t.mode) && t.started && t.result === null) t.time += STEP
  if (t.mode === 'spa') return sectorStep(t, offset)
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw)
  const x = s.x + offset * sin,
    z = s.z + offset * cos
  if (onPad(t.mode)) {
    // Project the centre onto the car axes. The opposite corner from
    // the pad centre reaches the circular wall first.
    const side = Math.abs(x * cos - z * sin) + 0.95
    const along = Math.abs(x * sin + z * cos) + 2.26
    t.impact = Math.hypot(side, along) >= padRadius
    return
  }
  const dx = 0.95 * Math.abs(cos) + 2.26 * Math.abs(sin),
    dz = 0.95 * Math.abs(sin) + 2.26 * Math.abs(cos)
  if (x - dx <= -8.69 || x + dx >= 9 || z - dz <= rear || z + dz >= end) {
    t.impact = true
    return
  }
  if (!t.started || t.result !== null) return
  if (t.mode === 'slalom') {
    const gate = gates[t.gate]
    if (gate && oldZ < gate.z && s.z >= gate.z) {
      const at = oldX + ((s.x - oldX) * (gate.z - oldZ)) / (s.z - oldZ)
      if (Math.abs(at + offset * sin - gate.x) + dx > halfGate) t.misses++
      t.gate++
    }
    if (s.z >= finish) {
      t.time -= (STEP * (s.z - finish)) / (s.z - oldZ)
      t.result = t.time + 2 * t.misses
    }
    return
  }
  const speed = Math.hypot(s.u, s.v)
  if (t.acceleration === null && s.u > 0 && oldSpeed < target && speed >= target)
    t.acceleration = t.time - (STEP * (speed - target)) / (speed - oldSpeed)
  if (t.acceleration === null) return
  // Distance begins at the downward crossing, independent of the driver's reaction time.
  if (t.brakingAt === null && oldSpeed >= target && speed < target)
    t.brakingAt = distance + ((s.distance - distance) * (oldSpeed - target)) / (oldSpeed - speed)
  if (t.brakingAt !== null && speed === 0) t.result = s.distance - t.brakingAt
}
