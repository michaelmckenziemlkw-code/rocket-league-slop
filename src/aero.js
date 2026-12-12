import * as T from 'three'
import { paint, surface } from './objects.js'

// Radius of the front bumper sampled from the model in metres at 10 cm intervals.
// The curved splitter, vent surrounds and mesh inserts share this section.
const profile = [0, 0.001, 0.004, 0.01, 0.02, 0.038, 0.066, 0.106, 0.161, 0.255]
function sweep(x) {
  const u = Math.abs(x) * 10
  return T.MathUtils.lerp(profile[Math.floor(u)], profile[Math.ceil(u)], u % 1)
}
function sheet(assembly, surface, point) {
  const geo = new T.PlaneGeometry(1, 1, 44, 10)
  const { uv, position } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = point(uv.getX(i), uv.getY(i))
    position.setXYZ(i, x, y, z - sweep(x))
  }
  geo.computeVertexNormals()
  const part = new T.Mesh(geo, surface)
  part.castShadow = part.receiveShadow = true
  assembly.add(part)
}
function grille() {
  const honeycomb = paint(864, 144, (g, w, h) => {
    g.fillStyle = '#08090b'
    g.fillRect(0, 0, w, h)
    for (let i = -1; i <= w / 12; i++)
      for (let j = -1; j <= h / 14; j++) {
        const x = i * 12,
          y = j * 14 + (i % 2) * 7
        g.strokeStyle = '#939398'
        g.lineWidth = 1.9
        g.beginPath()
        for (let k = 0; k < 6; k++)
          g.lineTo(x + Math.cos((k * Math.PI) / 3) * 8, y + Math.sin((k * Math.PI) / 3) * 8)
        g.closePath()
        g.stroke()
      }
    const shade = g.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, '#000')
    shade.addColorStop(0.8, '#0002')
    shade.addColorStop(1, '#0009')
    g.fillStyle = shade
    g.fillRect(0, 0, w, h)
  })
  return surface(0xffffff, 0.78, 0.09, { map: honeycomb })
}
export function aero(car) {
  const trim = surface(0x252731, 0.34, 0.68)
  const mesh = grille()
  // The intake follows the recessed lower nose and tapers toward the bonnet.
  for (const bezel of [true, false]) {
    const margin = bezel ? 0 : 0.014
    sheet(car, bezel ? trim : mesh, (u, v) => {
      const x = (u * 2 - 1) * (0.435 - v * 0.094 - margin)
      const y = 0.172 + margin + (0.165 - margin * 2) * v + 0.01 * (1 - Math.pow(2 * u - 1, 2))
      return [x, y, 2.142 + Math.abs(y - 0.225) * 0.28 + (bezel ? 0 : 0.004)]
    })
  }
  for (const side of [1, -1]) {
    for (const bezel of [true, false]) {
      const margin = bezel ? 0 : 0.016
      sheet(car, bezel ? trim : mesh, (u, v) => {
        const t = side === 1 ? u : 1 - u
        const x = side * (0.57 + v * 0.063 + margin + t * (0.235 - 0.081 * v - 2 * margin))
        const y = 0.193 + margin + 0.024 * t + v * (0.11 + 0.046 * t - margin * 2)
        return [x, y, 2.143 + Math.abs(y - 0.225) * 0.285 + (bezel ? 0 : 0.004)]
      })
    }
  }
  const carbon = surface(0x17181c, 0.3, 0.43, { side: T.DoubleSide })
  sheet(car, carbon, (u, v) => [
    (u * 2 - 1) * 0.84,
    0.113 + 0.015 * v + 0.019 * Math.pow(2 * u - 1, 6),
    2.242 - 0.016 * v,
  ])
  sheet(car, carbon, (u, v) => [
    (u * 2 - 1) * 0.84,
    0.128 + 0.019 * Math.pow(2 * u - 1, 6),
    2.226 - 0.51 * v,
  ])
  const badge = surface(0xd0d0cb, 0.23, 0.78)
  const shape = new T.Shape()
  shape.moveTo(-0.064, 0)
  shape.lineTo(-0.032, 0)
  shape.lineTo(0, 0.042)
  shape.lineTo(0.015, 0.021)
  shape.lineTo(-0.002, 0.021)
  shape.lineTo(0.012, 0)
  shape.lineTo(0.064, 0)
  shape.lineTo(0.006, 0.074)
  shape.lineTo(-0.008, 0.074)
  shape.closePath()
  const emblem = new T.Mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 0.003,
      bevelSize: 0.001,
      bevelThickness: 0.001,
      bevelSegments: 2,
    }),
    badge,
  )
  emblem.position.set(0, 0.513, 2.147)
  emblem.rotation.x = -0.735
  car.add(emblem)
}
