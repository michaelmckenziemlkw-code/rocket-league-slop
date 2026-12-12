import { createCar, tick, STEP } from '../src/drive/gt3.js'
import { gates, newTrial, stepTrial } from '../src/drive/trial.js'

// Test driver only. Steering is ramped over 1.5 s, then fixed. Hold approximately
// 80 km/h with the throttle, giving the tyres time to reach a steady slip angle.
export function corner(wet, steer) {
  const car = createCar(),
    u = 80 / 3.6
  for (let n = 0; n < 10 / STEP && car.u < u; n++) tick(car, { gas: 1, wet })
  for (let n = 0; n < 10 / STEP; n++) {
    const gas = Math.max(0, Math.min(1, 0.15 + (u - car.u) * 1.5))
    tick(car, { gas, steer: steer * Math.min(1, (n * STEP) / 1.5), wet })
  }
  return {
    speed: Math.hypot(car.u, car.v) * 3.6,
    g: car.ay / 9.81,
    radius: Math.hypot(car.u, car.v) / car.rate,
    front: (car.wheels[0].angle * 180) / Math.PI,
    rear: (car.wheels[2].angle * 180) / Math.PI,
  }
}

// Pure pursuit with fixed preview time. No access to tyre loads or friction.
export function slalom(wet, speed) {
  const t = newTrial('slalom'),
    s = t.car
  const spacing = gates[1].z - gates[0].z
  let peak = 0
  for (let n = 0; n < 35 / STEP && t.result === null && !t.impact; n++) {
    const d = Math.max(9, s.u * 0.5)
    const z = s.z + d - gates[0].z
    const goal = gates[0].x * (z > 0 ? Math.cos((Math.PI * z) / spacing) : Math.max(0, 1 + z / 65))
    const error = goal - s.x - s.yaw * d
    const steer = (2 * 2.397 * error) / (d * d * 0.565)
    const gas = Math.max(0, Math.min(1, 0.15 + 0.7 * (speed - s.u)))
    stepTrial(t, { gas, steer, wet })
    peak = Math.max(peak, Math.abs(s.ay / 9.81))
  }
  return { time: t.time, misses: t.misses, impact: t.impact, peak, finished: t.result !== null }
}
export function stopFrom100(wet, abs = true) {
  const t = newTrial()
  for (let n = 0; n < 20 / STEP && t.result === null; n++) {
    const braking = t.acceleration !== null
    stepTrial(t, { gas: braking ? 0 : 1, brake: braking ? 1 : 0, wet, abs })
  }
  return t.result
}
if (import.meta.main) {
  const rows = []
  for (const wet of [0, 0.5, 1]) {
    const turn = corner(wet, 0.12)
    rows.push({
      wet,
      '100–0 ABS (м)': stopFrom100(wet).toFixed(2),
      '100–0 без ABS (м)': stopFrom100(wet, false).toFixed(2),
      'Скорость (км/ч)': turn.speed.toFixed(2),
      'Радиус (м)': turn.radius.toFixed(2),
      g: turn.g.toFixed(2),
      'Увод ПЛ (°)': turn.front.toFixed(2),
      'Увод ЗЛ (°)': turn.rear.toFixed(2),
      'Промахи 21 м/с': slalom(wet, 21).misses,
      'Промахи 24 м/с': slalom(wet, 24).misses,
    })
  }
  console.table(rows)
}
