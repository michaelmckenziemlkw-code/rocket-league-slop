import * as T from 'three'
import { SPA_JOIN, SPA_END, spaPoint, spaSurface } from './spa.js'

// A racing line controls the darkening of the aggregate only. The driver
// and the physics never read this table. Station and lateral offset in m.
const rubber = [
  [168, 4.1],
  [212, 5.1],
  [250, -6.2],
  [289, 5.2],
  [390, 3.8],
  [530, -3.3],
  [633, -2.5],
  [806, -4.5],
  [864, -2.4],
  [914, 5.2],
  [1008, -5.2],
  [1080, -1.7],
  [1151, 4.6],
  [1228, -4.3],
  [1320, -1],
  [1380, 3.4],
  [1450, -3.5],
  [1520, -0.8],
  [1850, 2],
]
function groove(s) {
  let i = 1
  while (i < rubber.length - 1 && s > rubber[i][0]) i++
  const [a, x] = rubber[i - 1],
    [b, y] = rubber[i]
  const u = Math.min(1, (s - a) / (b - a))
  return x + (y - x) * u * u * (3 - 2 * u)
}

// Independent ribbons can be culled at each bend. A common station grid
// prevents cracks where the pavement meets a rumble strip or a runoff.
export function ribbonGeometry(start, end, step, detail) {
  const pos = [],
    uv = [],
    lanes = [],
    fringe = [],
    indices = []
  const n = Math.ceil((end - start) / step)
  const ribs = detail ? 10 : 1
  const road = detail ? 8 : 4
  const outer = detail ? 6 : 3
  const columns = 2 * (road + ribs + outer) + 1
  for (let i = 0; i <= n; i++) {
    const s = start + ((end - start) * i) / n
    const p = spaPoint(s)
    const line = groove(s)
    for (const dir of [-1, 1]) {
      const wall = dir === 1 ? p.left : p.right
      const apron = dir === 1 ? p.apronLeft : p.apronRight
      const width = dir === 1 ? p.kerbLeft : p.kerbRight
      const gravel = spaSurface(s, dir * (wall + 1)) === 'gravel' ? 1 : 0
      const h = p.halfWidth
      const shoulder = Math.max(0.08, width)
      for (
        let j = dir < 0 ? road + ribs + outer : 1;
        j >= 0 && j <= road + ribs + outer;
        j += dir
      ) {
        const a =
          j <= road
            ? (h * j) / road
            : j <= road + ribs
              ? h + (shoulder * (j - road)) / ribs
              : h + shoulder + ((wall + 0.1 - h - shoulder) * (j - road - ribs)) / outer
        const k = dir * a
        const x = p.x + p.dz * k,
          z = p.z - p.dx * k
        const y = j > road && j <= road + ribs && width > 0 ? spaPoint(s, k).y : p.y + p.bank * k
        pos.push(x, y, z)
        uv.push(x / 3.6, -z / 3.6)
        lanes.push(k, s, h, line)
        fringe.push(width, apron, gravel, wall - a)
      }
    }
    if (i === n) continue
    for (let j = 0; j < columns - 1; j++) {
      const v = i * columns + j
      indices.push(v, v + columns, v + 1, v + 1, v + columns, v + columns + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('lane', new T.Float32BufferAttribute(lanes, 4))
  geo.setAttribute('margin', new T.Float32BufferAttribute(fringe, 4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}
export function createRibbon(material) {
  const group = new T.Group()
  const areas = [
    [SPA_JOIN, 224, 0.5],
    [224, 280, 0.125],
    [280, 396, 0.25],
    [396, 868, 1],
    [868, 1292, 0.25],
    [1292, SPA_END, 1],
  ]
  for (const [a, b, step] of areas) {
    for (let s = a; s < b; s += 96) {
      const road = new T.Mesh(ribbonGeometry(s, Math.min(s + 96, b), step, step < 1), material)
      road.receiveShadow = true
      group.add(road)
    }
  }
  return group
}
