import { createCar, tick, STEP } from '../src/drive/gt3.js'

export function sprint(wet = 0, abs = true) {
  const car = createCar()
  let acceleration, start, sixty, brakeAt
  for (let i = 0; i < 20 / STEP; i++) {
    const mph = car.u / 0.44704
    if (!sixty && mph >= 60) sixty = i * STEP
    if (!acceleration && car.u >= 100 / 3.6) {
      acceleration = i * STEP
      start = car.distance
      brakeAt = car.u * 3.6
    }
    tick(car, { gas: acceleration ? 0 : 1, brake: acceleration ? 1 : 0, abs, wet })
    if (acceleration && !car.u)
      return { sixty, acceleration, brakeAt, stopping: car.distance - start }
  }
  throw Error('Sprint did not finish')
}

export function vmax() {
  const car = createCar()
  let mph124, kmh200
  for (let i = 0; i < 90 / STEP; i++) {
    tick(car, { gas: 1 })
    if (!kmh200 && car.u >= 200 / 3.6) kmh200 = (i + 1) * STEP
    if (!mph124 && car.u >= 124 * 0.44704) mph124 = (i + 1) * STEP
  }
  return { mph124, kmh200, speed: car.u * 3.6 }
}

if (import.meta.main) {
  const rows = []
  for (const [weather, wet] of [
    ['Сухо', 0],
    ['Влажно', 0.5],
    ['Дождь', 1],
  ])
    for (const abs of [true, false]) {
      const { sixty, acceleration, brakeAt, stopping } = sprint(wet, abs)
      rows.push({
        Покрытие: weather,
        ABS: abs,
        '0–60 mph (с)': sixty.toFixed(3),
        '0–100 км/ч (с)': acceleration.toFixed(3),
        'Начало торможения (км/ч)': brakeAt.toFixed(2),
        'До остановки (м)': stopping.toFixed(2),
      })
    }
  console.table(rows)
  const { mph124, kmh200, speed } = vmax()
  console.log('0–200 км/ч', kmh200.toFixed(3), 'с')
  console.log('0–124 mph', mph124.toFixed(3), 'с, через 90 с', speed.toFixed(2), 'км/ч')
}
