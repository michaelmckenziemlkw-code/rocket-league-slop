// Axles in metres, measured from the centre of the model, with the nose along +Z.
// Each pair is the half-track and the longitudinal position.
export const cars = [
  {
    id: 'formula',
    name: 'Formula 1',
    series: '2022',
    finish: 0,
    axles: [0.845, 1.406, 0.792, -2.13],
    floor: [0.47, 1.67],
    headlights: false,
  },
  {
    id: 'gt3',
    name: 'Porsche 911',
    series: 'GT3 RS 4.0 · 997',
    finish: 1,
    axles: [0.795, 1.187, 0.795, -1.21],
    floor: [0.71, 1.53],
    headlights: true,
  },
  {
    id: 'mazda',
    name: 'Mazda3',
    series: 'Седан',
    finish: 4,
    axles: [0.77, 1.396, 0.77, -1.34],
    floor: [0.75, 1.58],
    headlights: true,
  },
  {
    id: 'car',
    name: 'Genesis',
    series: 'Concept',
    finish: 0,
    axles: [0.98, 1.255, 0.98, -1.545],
    floor: [0.74, 1.42],
    headlights: true,
  },
]
// Name, pigment, trim, metallic response, base roughness and lacquer roughness.
export const finishes = [
  ['Магма', 0xfc4909, 0x231e21, 0.71, 0.275, 0.07],
  ['Ледник', 0xd3d9df, 0x161b23, 0.35, 0.37, 0.059],
  ['Ультрамарин', 0x1254bf, 0x0b121e, 0.82, 0.26, 0.062],
  ['Графит', 0x545860, 0x141519, 0.87, 0.31, 0.135],
  ['Рубин', 0xc90718, 0x15151b, 0.76, 0.23, 0.054],
  ['Лайм', 0xbadc22, 0x121921, 0.29, 0.41, 0.085],
]
const key = 'apex.genesis.garage.v1'
export function preferences() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(key))
  } catch {}
  const colors = {}
  for (const car of cars) {
    const value = saved?.colors?.[car.id]
    colors[car.id] = Number.isInteger(value) && finishes[value] ? value : car.finish
  }
  let active = cars.find((c) => c.id === saved?.id) ?? cars[0]
  return {
    colorFor: (car) => colors[car.id],
    get active() {
      return active
    },
    get finish() {
      return colors[active.id]
    },
    select(car, index = colors[car.id]) {
      active = car
      colors[car.id] = index
      try {
        localStorage.setItem(key, JSON.stringify({ id: car.id, colors }))
      } catch {}
    },
  }
}
