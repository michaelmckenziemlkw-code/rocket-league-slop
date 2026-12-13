import * as T from 'three'
import { rng } from '../objects.js'
import { SPA_START, SPA_END, spaPoint } from './spa.js'

const { sin, cos, PI, hypot } = Math
const { smoothstep } = T.MathUtils

// Unit-height trees. Finer meshes add secondary foliage to the same basic
// branch pattern. Vertex light accounts for the dark interior of the canopy.
function timber(spruce, level) {
  const rand = rng(spruce ? 9432 : 4521)
  const verts = [],
    uv = [],
    rgb = []
  function triangle(a, b, c, trunk = false) {
    for (const [x, y, z, v] of [a, b, c]) {
      verts.push(x, y, z)
      if (trunk) rgb.push(v * 1.7, v, v * 0.72)
      else rgb.push(v * 0.65, v, v * 0.68)
    }
    const u = rand(),
      v = rand()
    uv.push(u, v, u + 0.19, v + 0.07, u + 0.02, v + 0.25)
  }
  const rings = spruce ? [3, 5, 9] : [2, 4, 6]
  const count = rings[level]
  const sides = [5, 8, 14][level]
  if (level > 0) {
    for (let k = 0; k < sides; k++) {
      const t = (2 * PI * k) / sides
      const u = (2 * PI * (k + 1)) / sides
      triangle(
        [0.017 * cos(t), -0.045, 0.017 * sin(t), 0.14],
        [0.017 * cos(u), -0.045, 0.017 * sin(u), 0.14],
        [0, 0.67, 0, 0.27],
        true,
      )
    }
  }
  for (let i = 0; i < count; i++) {
    const f = i / count
    const base = spruce ? 0.16 + f * 0.79 : 0.25 + f * 0.67
    const top = Math.min(1, base + 1.18 / count + 0.12)
    const w = spruce ? 0.199 * (1 - 0.83 * f) : 0.22 * Math.sqrt(1 - (f - 0.23) ** 2)
    const offset = (spruce ? 0.013 : 0.056) * sin(2 * i)
    const vertex = (j, scale = 1) => {
      const t = ((j + 0.28 * i) * 2 * PI) / sides
      const r = w * scale * (0.86 + 0.18 * cos(37 * t))
      const h = base + 0.044 * sin(8 * t) + (1 - scale) * 0.17
      const lit = (0.47 + f * 0.42) * (0.77 + rand() * 0.4)
      return [r * cos(t) + offset, h, r * sin(t), lit]
    }
    const center = [0, top, offset, i === count - 1 ? 1 : 0.22]
    for (let j = 0; j < sides; j++) {
      const a = vertex(j),
        b = vertex(j + 1)
      if (level < 2) triangle(center, b, a)
      else {
        const mid = vertex(j + 0.5, 0.65)
        mid[1] += 0.025
        triangle(center, mid, a)
        triangle(center, b, mid)
        triangle(mid, b, a)
        const tip = vertex(j + 0.5, 1.17)
        if (!spruce) tip[1] += 0.064
        triangle(mid, tip, a)
        triangle(mid, b, tip)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

export function plantForest(site, land, needles) {
  const random = rng(2412)
  const species = [true, false].map((spruce) => [0, 1, 2].map((level) => timber(spruce, level)))
  const tree = new T.Object3D()
  const tint = new T.Color()
  const layers = []
  const path = []
  for (let s = SPA_START; s <= SPA_END; s += 90) path.push(spaPoint(s))

  function grove(x0, z0, size) {
    const x1 = x0 + size / 2,
      z1 = z0 + size / 2
    let d = Infinity
    for (const p of path) d = Math.min(d, hypot(p.x - x1, p.z - z1))
    if (d > 1800 + size * 0.71) return
    if (size > 120 && d < 380 + size * 0.71) {
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) grove(x0 + 120 * i, z0 + 120 * j, 120)
      }
      return
    }
    const stems = [[], []]
    const fraction = smoothstep(d, 90, 600)
    const count = Math.ceil((size * size) / (41 + fraction * 200))
    for (let i = 0; i < count; i++) {
      const x = x0 + random() * size
      const z = z0 + random() * size
      const { y, cover, distance } = land.sample(x, z)
      if (cover <= random() || distance < 10) continue
      const cluster = sin(x / 23) * cos(z / 36)
      const kind = random() + 0.32 * cluster > 0.77 ? 1 : 0
      const h = (kind ? 9 : 13) + random() * 13 + 4 * sin(x / 58 + sin(z / 60)) + 3 * cluster
      const width = h * (0.82 + 0.49 * random() + 0.62 * fraction)
      tree.position.set(x, y - 0.45 - 2 * fraction, z)
      tree.rotation.y = 2 * PI * random()
      tree.scale.set(width, h, width)
      tree.updateMatrix()
      tint.setHSL(
        (kind ? 0.205 : 0.267) + random() * 0.073,
        0.26 + random() * 0.31,
        0.052 + 0.044 * kind + random() * 0.087,
      )
      stems[kind].push([tree.matrix.clone(), tint.clone()])
    }
    stems.forEach((instances, kind) => {
      if (!instances.length) return
      const shapes = species[kind]
      const mesh = new T.InstancedMesh(shapes[0], needles, instances.length)
      for (let i = 0; i < instances.length; i++) {
        const [matrix, color] = instances[i]
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      }
      // A conservative bound includes every level even when the density
      // slider later restores all instances from an initially sparse forest.
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += 6
      mesh.receiveShadow = size <= 120
      mesh.matrixAutoUpdate = false
      site.add(mesh)
      layers.push({ mesh, shapes, count: mesh.count, x1, z1 })
    })
  }
  const span = 360
  const cells = (axis) => path.map((p) => Math.floor(p[axis] / span))
  const xs = cells('x'),
    zs = cells('z')
  for (let i = Math.min(...xs) - 5; i <= Math.max(...xs) + 5; i++)
    for (let j = Math.min(...zs) - 5; j <= Math.max(...zs) + 5; j++) grove(span * i, span * j, span)

  return {
    density(fraction) {
      for (const { mesh, count } of layers) mesh.count = Math.round(count * fraction)
    },
    follow({ x, z }) {
      for (const { mesh, shapes, x1, z1 } of layers) {
        const r2 = (x - x1) ** 2 + (z - z1) ** 2
        mesh.geometry = shapes[r2 < 158 ** 2 ? 2 : r2 < 420 ** 2 ? 1 : 0]
        mesh.castShadow = r2 < 240 ** 2
      }
    },
  }
}
