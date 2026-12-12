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
    verge * 0.122 +
    Math.min(1, verge / 164) *
      (18 * sin(x * 0.016 + z * 0.012) +
        12 * cos(x * 0.021 - z * 0.009) +
        3 * sin(x * 0.24 + z * 0.15))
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
  const layers = []
  function canopyLayer(mesh) {
    // Randomise placement order so reducing instance count thins the whole forest.
    layers.push([mesh, mesh.count])
    inner.add(mesh)
  }
  const bark = surface(0xffffff, 0.93, 0)
  const canopy = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const crowns = [spruceGeometry(random, 106, 2), spruceGeometry(random, 45, 0)]
  const scratch = new T.Object3D()
  for (let row = 0; row < 14; row++) {
    const near = row < 3
    for (const side of [1, -1]) {
      const count = near ? 83 : 67
      const stems = new Section(inner)
      const trees = new T.InstancedMesh(crowns[near ? 0 : 1], canopy, count)
      for (let j = 0; j < count; j++) {
        const z =
          ((((j * 37) % count) + random()) / count) * (near ? 490 : 810) - (near ? 335 : 480)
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
        if (near)
          stems.rod(bark, 0x3c3128, [x, y - 1.5, z], [x, y + height * 0.58, z], height * 0.009)
      }
      canopyLayer(trees)
      if (near) {
        stems.flush()
        const trunks = inner.children.at(-1)
        layers.push([trunks, trunks.count])
      }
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
    canopyLayer(ridge)
  }
  // Staggered, receding ridge lines behind the first band of trees.
  for (const sign of [-1, 1]) {
    for (let band = 0; band < 3; band++) {
      const geo = new T.PlaneGeometry(2600, 1, 420, 1)
      const positions = geo.attributes.position
      for (let j = 0; j < positions.count; j++) {
        const x = positions.getX(j)
        const z = sign * (630 + band * 278 + sin(x * 0.004) * 38) - 83
        const height =
          92 +
          band * 75 +
          26 * cos(x * 0.016 + band * 5) +
          14 * sin(x * 0.032 + band * 3) +
          8 * sin(x * 0.063) +
          random() * 8
        positions.setXYZ(j, x, positions.getY(j) > 0 ? height : -20, z)
      }
      const ridge = new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          color: [0x32473f, 0x405862, 0x586973][band],
          side: T.DoubleSide,
        }),
      )
      scene.add(ridge)
    }
  }
  // Clumps of windblown meadow grass and small flowers behind the guardrails.
  const blades = [],
    colors = []
  for (let i = 0; i < 80; i++) {
    const x = random() * 1.8 - 0.9,
      z = random() - 0.5,
      h = 0.12 + random() * 0.42
    const v = new T.Color().setHSL(0.16 + random() * 0.1, 0.5, 0.18 + random() * 0.17)
    blades.push(
      x,
      0,
      z,
      x + 0.032,
      0,
      z + 0.017,
      x + 0.04 + random() * 0.12,
      h,
      z + 0.12 * random(),
    )
    colors.push(...v.clone().multiplyScalar(0.32), ...v, ...v.clone().multiplyScalar(1.3))
    if (i % 11 === 0) {
      blades.push(x + 0.06, h, z, x + 0.14, h + 0.02, z + 0.04, x + 0.07, h + 0.07, z + 0.02)
      colors.push(0.8, 0.57, 0.1, 1, 0.81, 0.19, 0.98, 0.89, 0.45)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const meadow = new T.InstancedMesh(geo, canopy, 1250)
  for (let j = 0; j < meadow.count; j++) {
    const z = random() * 490 - 335
    const x = 10.14 + random() * 1.45
    scratch.position.set(x, -0.025, z)
    scratch.scale.setScalar(0.7 + random() * 0.48)
    scratch.rotation.y = random() * 6
    scratch.updateMatrix()
    meadow.setMatrixAt(j, scratch.matrix)
  }
  meadow.receiveShadow = true
  canopyLayer(meadow)
  // Keep the culling bounds valid when a saved low density is later raised.
  for (const [mesh] of layers) mesh.computeBoundingSphere()
  // The reflecting camera must not see the underside of the embankment.
  return {
    land,
    density(fraction) {
      for (const [mesh, total] of layers) mesh.count = Math.round(total * fraction)
    },
  }
}
