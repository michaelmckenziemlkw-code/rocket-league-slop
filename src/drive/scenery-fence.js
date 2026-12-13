import * as T from 'three'
import { Section, surface } from '../objects.js'
import { SPA_JOIN, SPA_START, SPA_END, spaPoint } from './spa.js'

export function edge(s, side, gap = 0) {
  const p = spaPoint(s)
  return spaPoint(s, side * ((side > 0 ? p.left : p.right) + gap))
}

// A swept cross-section keeps the track-facing edge on the collision
// boundary even around the hairpin and across changes in grade and width.
function ribbon(site, material) {
  const pos = [],
    color = [],
    uv = [],
    index = []
  function strip(a, b, profile, tint, u, v) {
    const k = pos.length / 3
    for (const [j, [offset, height, tex]] of profile.entries()) {
      for (const [point, x] of [
        [a, u],
        [b, v],
      ]) {
        const { p, dx, dz } = point
        pos.push(p.x + dx * offset, p.y + height, p.z + dz * offset)
        color.push(tint.r, tint.g, tint.b)
        uv.push(x, tex)
      }
      if (!j) continue
      const i = k + (j - 1) * 2
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
  }
  function flush() {
    const geo = new T.BufferGeometry()
    geo.setIndex(index)
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.castShadow = !material.transparent
    mesh.receiveShadow = !material.transparent
    site.add(mesh)
  }
  return { strip, flush }
}

const concrete = [
  [0, -0.65, -0.54],
  [0, 1.05, 0.84],
  [0.61, 1.05, 1],
  [0.61, -4, -1],
]
const impact = [
  [0, -0.85, 0],
  [0, 0.84, 0.74],
  [0.047, 0.93, 0.78],
  [0.76, 0.93, 1],
  [0.76, -4, 0],
]
const guard = [
  [0.1, -0.9, -1],
  [0.1, 0.13, 0],
]
for (let i = 0; i < 3; i++) {
  for (const [x, h] of [
    [0.08, 0],
    [0, 0.055],
    [0, 0.133],
    [0.08, 0.21],
    [0.08, 0.26],
  ]) {
    guard.push([x, 0.13 + i * 0.26 + h, i * 0.26 + h])
  }
}
guard.push([0.52, 0.91, 1], [0.52, -4, 0])
const fence = [
  [0.37, 0.88, 0],
  [0.37, 3.8, 1],
  [-0.22, 4.34, 1.28],
]
const yellow = new T.Color(0xf9c823),
  red = new T.Color(0xc72020)
const steel = new T.Color(0xa6acb0),
  gray = new T.Color(0xb7b4af),
  white = new T.Color(0xffffff)

function sample(s, side) {
  const p = edge(s, side)
  return { p, dx: side * Math.cos(p.yaw), dz: -side * Math.sin(p.yaw) }
}
function anchors({ p, dx, dz }) {
  return [0.8, 3.81, 4.35].map((h, i) => {
    const x = i === 2 ? -0.22 : 0.39
    return [p.x + dx * x, p.y + h, p.z + dz * x]
  })
}

// Boards are on the pit wall, above the foot of the concrete. Keeping
// them on the swept ribbon prevents floating decals on the descent.
function panels(site, signs) {
  const panel = [
    [-0.014, 0.16, 0],
    [-0.014, 0.94, 1],
  ]
  const names = [signs.brand, signs.wall, signs.ad]
  for (let n = 0; n < 6; n++) {
    const front = names[n % 3].clone()
    front.side = T.DoubleSide
    const sheet = ribbon(site, front)
    const start = 448 + n * 72
    for (let i = 0; i < 63; i++) {
      const t = start + i
      const u = (i % 7) / 7
      sheet.strip(sample(t, -1), sample(t + 1, -1), panel, white, 1 - u, 1 - u - 1 / 7)
    }
    sheet.flush()
  }
}

export function buildWalls(site, maps, net, metal, signs) {
  const cement = surface(0xffffff, 0.83, 0, {
    side: T.DoubleSide,
    vertexColors: true,
    map: maps.cement,
    normalMap: maps.cementN,
  })
  const paint = surface(0xffffff, 0.5, 0.08, {
    side: T.DoubleSide,
    vertexColors: true,
    normalMap: maps.cementN,
    normalScale: new T.Vector2(0.39, 0.39),
  })
  const zinc = surface(0xffffff, 0.39, 0.63, { side: T.DoubleSide, vertexColors: true })

  for (const side of [-1, 1]) {
    let a = sample(SPA_JOIN, side)
    let offset = 0,
      prev = anchors(a),
      post = 0
    for (let start = SPA_JOIN; start < SPA_END; start += 160) {
      const wall = new Map(),
        wire = ribbon(site, net),
        supports = new Section(site)
      const end = Math.min(start + 160, SPA_END)
      for (let s = start; s < end; ) {
        // Tighter chords at the hairpin keep the front face within a few
        // millimetres of the physical edge despite the wide gravel trap.
        const step = s >= 224 && s < 280 ? 0.125 : s < 340 || (s >= 868 && s < 1292) ? 0.5 : 1
        const t = Math.min(end, s + step)
        const b = sample(t, side)
        const span = Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z)
        const blocks = (s >= 211 && s < 391) || (s >= 886 && s < 1230)
        const rail = s >= 1230 || (s > 390 && side > 0 && s < 886)
        const mat = blocks ? paint : rail ? zinc : cement
        const profile = blocks ? impact : rail ? guard : concrete
        const tint = blocks ? (Math.floor(offset / 8) % 2 ? yellow : red) : rail ? steel : gray
        if (!wall.has(mat)) wall.set(mat, ribbon(site, mat))
        wall.get(mat).strip(a, b, profile, tint, offset / 3, (offset + span) / 3)
        wire.strip(a, b, fence, white, offset / 3, (offset + span) / 3)
        offset += span
        if (offset >= post || t === SPA_END) {
          const points = anchors(b)
          supports.rod(metal, 0x575e61, points[0], points[1], 0.083, true)
          supports.rod(metal, 0x575e61, points[1], points[2], 0.041)
          for (const i of [1, 2]) supports.rod(metal, 0x687075, prev[i], points[i], 0.037, true)
          prev = points
          post = offset + 2.7
        }
        a = b
        s = t
      }
      for (const strip of wall.values()) strip.flush()
      wire.flush()
      supports.flush()
    }
  }

  if (signs) panels(site, signs)

  // The actual end faces remain visible after crossing the timed finish.
  const ends = new Section(site)
  for (const s of [SPA_START, SPA_END]) {
    const { left, right, yaw } = spaPoint(s)
    const n = Math.ceil((left + right) / 1.5)
    const w = (left + right) / n
    const direction = s === SPA_START ? -1 : 1
    for (let i = 0; i < n; i++) {
      const p = spaPoint(s, (i + 0.5) * w - right)
      ends.box(
        metal,
        i % 2 ? 0xf6ece2 : 0xe94c23,
        p.x + direction * 0.32 * Math.sin(yaw),
        p.y + 0.43,
        p.z + direction * 0.32 * Math.cos(yaw),
        w + 0.005,
        1.1,
        0.64,
        0,
        yaw,
      )
    }
  }
  ends.flush()
}
