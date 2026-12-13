import { createCar, tick, STEP } from '../src/drive/gt3.js'
import { balance } from '../src/drive/balance.js'

// Use the same speed and lateral acceleration on entry, not the same
// wheel angle. This keeps changes in steering ratio out of the comparison.
function settle(speed, wet, steer) {
  const car = createCar()
  for (let n = 0; n < 12 / STEP && car.u < speed; n++) tick(car, { gas: 1, wet })
  for (let n = 0; n < 4 / STEP; n++) {
    const gas = Math.max(0, Math.min(1, 0.15 + (speed - car.u) * 1.5))
    tick(car, { gas, wet, steer: steer * Math.min(1, n * STEP) })
  }
  return car
}
export function approachTurn(kmh, g, wet, direction = 1) {
  let low = 0,
    high = 0.24,
    steer,
    car
  for (let i = 0; i < 12; i++) {
    steer = (low + high) * 0.5
    car = settle(kmh / 3.6, wet, direction * steer)
    if (direction * car.ay < g * 9.81) low = steer
    else high = steer
  }
  if (Math.abs((direction * car.ay) / 9.81 - g) > 0.002 || Math.abs(car.u * 3.6 - kmh) > 0.5)
    throw new Error('Corner target not reached')
  return { car, steer: direction * steer, wet }
}
export function transient(entry, input) {
  const car = structuredClone(entry.car)
  const command = { wet: entry.wet, steer: entry.steer, ...input }
  let peakBeta = 0,
    peakYaw = 0,
    peakTC = 0
  const states = new Set()
  for (let n = 0; n < 1.5 / STEP; n++) {
    tick(car, command)
    const { beta, state } = balance(car)
    peakBeta = Math.max(Math.abs(beta), peakBeta)
    peakYaw = Math.max((Math.abs(car.rate) * 180) / Math.PI, peakYaw)
    peakTC = Math.max(peakTC, car.tc)
    if (state) states.add(state)
  }
  return { peakBeta, peakYaw, peakTC, states, car }
}
if (import.meta.main) {
  const rows = []
  for (const [kmh, g, wet] of [
    [80, 0.72, 1],
    [108, 0.9, 0],
    [108, 1, 0],
  ]) {
    const entry = approachTurn(kmh, g, wet)
    for (const [event, input] of [
      ['Сброс', {}],
      ['Тормоз 30%', { brake: 0.3 }],
      ['Газ 100%', { gas: 1 }],
      ['Газ без TC', { gas: 1, tc: false }],
    ]) {
      const result = transient(entry, input)
      rows.push({
        kmh,
        g,
        wet,
        event,
        'β max °': result.peakBeta.toFixed(2),
        'Поворот °/с': result.peakYaw.toFixed(2),
        'TC %': Math.round(result.peakTC * 100),
      })
    }
  }
  console.table(rows)
}
