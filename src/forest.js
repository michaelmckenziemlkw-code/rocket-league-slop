import * as T from 'three'
import { rng, Section, surface } from './objects.js'

const { sin, cos, max, abs } = Math
function hill(x, z) {
  const verge = max(0, abs(x) - 32, abs(z + 83) - 330)
  const rise = Math.min(1, verge / 94)
  return (
    -0.085 +
    rise *
      (18 +
        11 * cos(x * 0.021 + z * 0.007) +
        6 * sin(z * 0.049) +
        2.4 * sin(x * 0.13 + z * 0.051) +
        1.2 * sin(x * 0.34 - z * 0.25)) +
    verge * 0.125
  )
}

// Each tree is a spiral of drooping, bifurcating boughs. Needles on the outside
// have lighter vertex colours, while the crown occludes light near the stem.
function spruceGeometry(random, levels, detail) {
  const pos = [],
    rgb = []
  function triangle(a, b, c, light) {
    for (const point of [a, b, c]) {
      pos.push(...point.slice(0, 3))
      const k = point[3] * light
      rgb.push(k * 0.52, k, k * 0.62)
    }
  }
  for (let n = 0; n < levels; n++) {
    const t = n / levels
    const y = 0.18 + 0.81 * t
    const angle = n * 2.399
    const size = (0.07 + 0.113 * random()) * Math.pow(1 - t, 0.63)
    const drop = size * (0.35 + random() * 0.44) - t * 0.044
    const root = [0, y, 0, 0.13]
    function point(d, w, h, lum) {
      return [
        size * (d * cos(angle) + w * sin(angle)),
        y - drop * d + h * size,
        size * (d * sin(angle) - w * cos(angle)),
        lum,
      ]
    }
    const ridge = point(0.44, 0, 0.19, 0.74)
    const light = (0.44 + 0.44 * random()) * (0.63 + t * 0.57)
    for (const side of [-1, 1]) {
      const flank = point(0.46, side * 0.4, -0.17, 0.54)
      const tip = point(1, 0, -0.074, 0.89)
      triangle(root, flank, ridge, light)
      triangle(flank, ridge, tip, light)
      for (let j = 0; j < detail; j++) {
        const d = 0.39 + (0.56 * j) / detail
        const tine = point(
          d + 0.19,
          side * (1 - d) * (0.61 + random() * 0.36),
          -0.29 * random(),
          0.96,
        )
        triangle(point(d - 0.24, 0, 0.1, 0.42), tine, point(d + 0.17, 0, 0.03, 0.77), light)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  return geo
}

export function buildForest(scene, art) {
  const random = rng(1827)
  const ground = new T.PlaneGeometry(1370, 1600, 200, 200).rotateX(-Math.PI / 2)
  const p = ground.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)))
  ground.computeVertexNormals()
  art.verge.repeat.set(194, 228)
  const land = new T.Mesh(ground, surface(0x838860, 1, 0, { map: art.verge }))
  land.receiveShadow = true
  scene.add(land)
  const inner = new T.Group()
  scene.add(inner)
  const s = new Section(inner)
  const bark = surface(0xffffff, 0.93, 0)
  const canopy = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const crowns = [spruceGeometry(random, 106, 2), spruceGeometry(random, 45, 0)]
  const scratch = new T.Object3D()
  for (let row = 0; row < 14; row++) {
    const near = row < 3
    for (const side of [1, -1]) {
      const count = near ? 74 : 58
      const trees = new T.InstancedMesh(crowns[near ? 0 : 1], canopy, count)
      for (let j = 0; j < count; j++) {
        const z = ((j + random()) / count) * (near ? 490 : 810) - (near ? 335 : 480)
        const x = side * (34 + random() * 11 + row * (near ? 7 : 13))
        const y = hill(x, z)
        const height = (near ? 12 : 17) + random() * 17
        const w = height * (0.73 + random() * 0.59)
        scratch.position.set(x, y - 1.6, z)
        scratch.rotation.y = random() * 6
        scratch.scale.set(w, height, w)
        scratch.updateMatrix()
        trees.setMatrixAt(j, scratch.matrix)
        trees.setColorAt(
          j,
          new T.Color().setHSL(
            0.22 + random() * 0.128,
            0.24 + random() * 0.31,
            0.07 + random() * 0.16,
          ),
        )
        if (near) s.rod(bark, 0x3c3128, [x, y - 1.5, z], [x, y + height * 0.58, z], height * 0.009)
      }
      inner.add(trees)
    }
  }
  // Close the vista beyond either end of the demonstration segment.
  for (const z0 of [-426, 272]) {
    const ridge = new T.InstancedMesh(crowns[1], canopy, 490)
    for (let i = 0; i < 490; i++) {
      const x = (random() - 0.5) * 310
      const z = z0 + Math.sign(z0) * random() * 132
      const h = 14 + random() * 26
      scratch.position.set(x, hill(x, z) - 4, z)
      scratch.rotation.y = random() * 6
      scratch.scale.setScalar(h)
      scratch.updateMatrix()
      ridge.setMatrixAt(i, scratch.matrix)
      ridge.setColorAt(i, new T.Color().setHSL(0.26, 0.41, 0.09 + random() * 0.085))
    }
    inner.add(ridge)
  }
  s.flush()
  // The reflecting camera must not see the underside of the embankment.
  return land
}
