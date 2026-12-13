import * as T from 'three'
import { rng } from '../objects.js'
import { spruceGeometry } from '../forest.js'
import { SPA_START, SPA_END, spaPoint } from './spa.js'

const { sin, cos, PI, hypot } = Math
const { smoothstep } = T.MathUtils

// Unit-height trees. Finer meshes resolve the individual sprays on a spruce
// or the lobes of a broadleaf crown. Vertex light darkens the interior.
function timber(spruce, level) {
  const rand = rng(spruce ? 9432 : 4521)
  const verts = [],
    uv = [],
    rgb = []
  function triangle(a, b, c, trunk = false) {
    for (const [x, y, z, v] of [a, b, c]) {
      verts.push(x, y, z)
      if (trunk) rgb.push(v * 2.45, v, v * 0.72)
      else rgb.push(v * 0.69, v, v * 0.63)
    }
    const u = rand(),
      v = rand()
    uv.push(u, v, u + 0.19, v + 0.07, u + 0.02, v + 0.25)
  }
  const tau = 2 * PI
  if (level > 0) {
    const n = level === 2 ? 8 : 4
    for (let k = 0; k < n; k++) {
      const t = (tau * k) / n,
        u = (tau * (k + 1)) / n
      triangle(
        [0.014 * cos(t), -0.045, 0.014 * sin(t), 0.19],
        [0.014 * cos(u), -0.045, 0.014 * sin(u), 0.19],
        [0, 0.67, 0, 0.27],
        true,
      )
    }
  }

  if (spruce && level > 0) {
    const boughs = level === 2 ? spruceGeometry(rand, 74, 1) : spruceGeometry(rand, 21, 0)
    verts.push(...boughs.attributes.position.array)
    rgb.push(...boughs.attributes.color.array)
    uv.push(...boughs.attributes.uv.array)
  } else {
    // Spiral of irregular sprays distributed over a rounded envelope.
    const count = spruce ? 3 : [2, 6, 24][level]
    const sides = [5, 5, 7][level]
    for (let i = 0; i < count; i++) {
      const f = i / count
      const t = i * 2.399
      const y = (spruce ? 0.08 : 0.31) + f * (spruce ? 0.84 : 0.59)
      const reach = 0.144 * Math.sqrt(1 - f) * (level === 2 ? 1 : level === 1 ? 0.7 : 0)
      const x = reach * cos(t),
        z = reach * sin(t)
      const radius = spruce ? 0.21 * (1 - 0.83 * f) : [0.216, 0.154, 0.109][level] * (1.1 - 0.3 * f)
      const light = (0.66 + 0.28 * f) * (0.81 + 0.3 * rand())
      const top = [x, Math.min(1, y + [0.55, 0.29, 0.145][level]), z, light * 1.14]
      const root = [x * 0.6, y - 0.088, z * 0.6, light * 0.18]
      const outline = []
      for (let j = 0; j < sides; j++) {
        const a = t + (tau * j) / sides
        const r = radius * (0.72 + rand() * 0.63)
        outline.push([
          x + r * cos(a),
          y + rand() * 0.11 - 0.04,
          z + r * sin(a),
          light * (0.4 + rand() * 0.45),
        ])
      }
      for (let j = 0; j < sides; j++) {
        const a = outline[j],
          b = outline[(j + 1) % sides]
        triangle(a, top, b)
        if (level > 0) triangle(a, b, root)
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
  const brush = rng(3941)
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
    if (size > 120 && d < 264 + size * 0.71) {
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
      const width = h * (0.91 + 0.57 * random() + 0.71 * fraction)
      tree.position.set(x, y - 0.45 - 2 * fraction, z)
      tree.rotation.y = 2 * PI * random()
      tree.scale.set(width, h, width)
      tree.updateMatrix()
      tint.setHSL(
        (kind ? 0.205 : 0.267) + random() * 0.073,
        0.16 + random() * 0.28,
        0.052 + 0.025 * kind + random() * 0.073,
      )
      stems[kind].push([tree.matrix.clone(), tint.clone()])
      // Scatter shorter broadleaf growth under the roadside canopy.
      if (distance < 70 && distance > 14 && brush() < 0.29) {
        const a = x + brush() * 5 - 2.5,
          b = z + brush() * 5 - 2.5
        const shrub = land.sample(a, b)
        if (shrub.cover < 0.22 || shrub.distance < 10) continue
        tree.position.set(a, shrub.y - 1, b)
        tree.scale.set(8 + brush() * 7, 3.5 + brush() * 4.1, 8 + brush() * 6)
        tree.updateMatrix()
        stems[1].push([
          tree.matrix.clone(),
          new T.Color().setHSL(0.195 + brush() * 0.075, 0.41, 0.13),
        ])
      }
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
        mesh.geometry = shapes[r2 < 152 ** 2 ? 2 : r2 < 341 ** 2 ? 1 : 0]
        mesh.castShadow = r2 < 240 ** 2
      }
    },
  }
}
