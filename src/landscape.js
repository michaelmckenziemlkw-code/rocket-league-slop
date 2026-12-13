import * as T from 'three'
import { rng } from './objects.js'

const { abs, max, floor, exp, hypot } = Math
const { smoothstep, lerp } = T.MathUtils

// Repeatable, smoothly interpolated value noise. Each octave samples the
// same small table in a different direction, in world metres.
const random = rng(9154)
const field = Float32Array.from({ length: 256 * 256 }, () => random() * 2 - 1)
const at = (x, z) => field[(x & 255) + ((z & 255) << 8)]
function noise(x, z, period) {
  const u = (0.8 * x + 0.6 * z) / period,
    v = (0.8 * z - 0.6 * x) / period
  const i = floor(u),
    j = floor(v)
  const a = smoothstep(u - i, 0, 1),
    b = smoothstep(v - j, 0, 1)
  return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b)
}

const shoulder = (x, z) => hypot(max(0, abs(x) - 32), max(0, abs(z + 83) - 330))
const bell = (x, width) => exp(-((x / width) ** 2))

// The straight is on a level shelf. The valley bends beyond the pits, so the
// spurs overlap when viewed from the grid and separate as the camera travels.
export function hill(x, z) {
  const d = shoulder(x, z)
  if (d === 0) return -0.085
  const side = abs(x),
    north = z > 0 ? 1 : -1
  const u = x * north + noise(x, z, 155) * 46
  const v = abs(z + 83) + noise(z, x, 224) * 62
  const foothills =
    35 * bell(v - 510 + u * 0.36, 115) * bell(u + 156, 165) +
    58 * bell(v - 687 - u * 0.28, 142) * bell(u - 225, 253) +
    82 * bell(v - 897 + u * 0.54, 180) * bell(u + 235, 288)
  const highlands =
    83 * bell(v - 1250 - u * 0.25, 210) * (0.8 + 0.34 * noise(z, x, 305)) +
    56 * bell(side - 810 + noise(x, z, 310) * 140, 175)
  const folds =
    33 * noise(x, z, 245) + 16 * noise(-z, x, 110) + 6 * noise(x, z, 49) + 2 * noise(z, -x, 21)
  const foot = 11 + 6 * noise(z, x, 78) + 3 * noise(x, z, 23)
  const cut = 1 - 0.32 * bell(x + 443, 253) * bell(z + 886, 400)
  const rise =
    foot * smoothstep(d, 0, 110) + smoothstep(d, 0, 270) * (foothills + highlands + folds)
  return (
    -0.085 +
    max(0.065 * d, (0.108 * d + rise) * (1 - 0.32 * bell(x, 120) * bell(v - 510, 240)) * cut)
  )
}

// Tree placement and ground colour use the same glades and drainage channels.
function woodland(x, z) {
  const cover = noise(x + 195, z, 132) + 0.55 * noise(z, x, 52) + 0.28 * noise(x, z, 19)
  return smoothstep(cover, -0.64, -0.08) * smoothstep(shoulder(x, z), 8, 70)
}

// Keep mesh spacing fine on the banks, relax it on the far side of the valley.
function axis(flat) {
  const positive = []
  for (let i = flat - 4; i > 0; i -= 6) positive.unshift(i)
  positive.push(flat)
  for (let t = 1; positive.at(-1) < 1840; t++) positive.push(flat + 4 * t + 0.068 * t * t)
  return [...positive.map((x) => -x).reverse(), 0, ...positive]
}

export function terrain(verge, pad = false) {
  const xs = axis(32),
    zs = axis(330)
  if (pad) {
    // A coarse bank triangle must never cut through the asphalt at its
    // inside edge. Keep its full diagonal below the 5 m clearance.
    for (const [grid, center] of [
      [xs, 0],
      [zs, 83],
    ]) {
      const local = Array.from({ length: 79 }, (_, i) => center + (i - 39) * 3)
      grid.splice(0, grid.length, ...grid.filter((x) => Math.abs(x - center) > 117), ...local)
      grid.sort((a, b) => a - b)
    }
  }
  const geo = new T.BufferGeometry()
  const count = xs.length * zs.length
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2))
  // Leave a narrow overlap along all four asphalt edges. Avoid coincident
  // road and ground surfaces in the road mirror and body reflection probe.
  const indices = []
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      if (!pad && xs[i] > -28 && xs[i + 1] < 16 && zs[j] > -322 && zs[j + 1] < 328) continue
      const a = j * xs.length + i,
        b = a + xs.length
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  geo.setIndex(indices)
  const { position, uv } = geo.attributes
  const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const fieldColor = new T.Color(0x92a379),
    shade = new T.Color(0x324331)
  const tint = new T.Color()
  let i = 0
  for (const dz of zs) {
    const z = dz - 83
    for (const x of xs) {
      const bank = smoothstep(shoulder(x, z), 8, 42)
      const cover = max(woodland(x, z), bank * (1 - smoothstep(shoulder(x, z), 75, 145)) * 0.86)
      const blend = pad ? smoothstep(hypot(x, z), 106, 112) : 1
      position.setXYZ(i, x, lerp(-0.085, hill(x, z), blend), z)
      uv.setXY(i, (x + 0.33 * z) / 11, (z - 0.33 * x) / 11)
      const light = 0.96 + 0.31 * noise(z, x, 68) + 0.22 * noise(x, z, 17)
      tint.copy(fieldColor).lerp(shade, cover).multiplyScalar(light)
      colors.setXYZ(i++, tint.r, tint.g, tint.b)
    }
  }
  geo.setAttribute('color', colors)
  geo.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ map: verge, vertexColors: true, roughness: 1 })
  const land = new T.Mesh(geo, material)
  land.receiveShadow = true
  return land
}

// Layered, solid crowns down to the last few pixels of the skyline. Vertex
// colours darken the recesses between sprays without per-tree shadow maps.
function crown(tiers, sides) {
  const rand = rng(tiers * 321 + sides)
  const pos = [],
    rgb = [],
    idx = [],
    uv = []
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / tiers,
      y = 0.06 + 0.82 * t
    const radius = (0.205 - 0.14 * t) * (0.92 + rand() * 0.16)
    const top = pos.length / 3
    pos.push(0, Math.min(1, y + 1.05 / tiers + 0.15), 0)
    uv.push(0.5, 0.8)
    rgb.push(0.51, 0.68, 0.44)
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides + tier * 1.72
      const w = radius * (0.75 + rand() * 0.5)
      const lit = (0.24 + 0.32 * t) * (0.65 + 0.45 * rand())
      pos.push(Math.cos(angle) * w, y + rand() * 0.095, Math.sin(angle) * w)
      uv.push(0.4 + 0.37 * Math.cos(angle), 0.47 + 0.31 * Math.sin(angle))
      rgb.push(lit * 0.63, lit, lit * 0.74)
      idx.push(top, top + 1 + ((i + 1) % sides), top + 1 + i)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

export function distantForest(addLayer, material) {
  const rand = rng(317)
  const shapes = [crown(3, 5), crown(1, 5)]
  const tree = new T.Object3D(),
    tint = new T.Color()
  // Separate blocks let the frustum skip trees behind the camera. Instances
  // are scattered within each block so the density slider works at any range.
  const span = 480
  for (let a = -3; a < 3; a++)
    for (let b = -3; b < 3; b++) {
      const distance = hypot(a + 0.5, b + 0.5) * span
      const near = distance < 850
      const count = near ? 3100 : 1360
      const trees = new T.InstancedMesh(shapes[near ? 0 : 1], material, count)
      let n = 0
      for (let j = 0; j < count; j++) {
        const x = (a + rand()) * span,
          z = (b + rand()) * span - 83
        const d = shoulder(x, z)
        if (d < 80 || rand() > woodland(x, z)) continue
        const height = 12 + rand() * 12 + 5 * noise(x, z, 86)
        const w = height * (0.84 + rand() * 0.71)
        tree.position.set(x, hill(x, z) - 5, z)
        tree.rotation.y = rand() * 6.28
        tree.scale.set(w, height, w * (0.9 + 0.3 * rand()))
        tree.updateMatrix()
        trees.setMatrixAt(n, tree.matrix)
        const deciduous = noise(x, z, 117) + rand() * 0.64
        tint.setHSL(
          0.303 - 0.088 * deciduous,
          0.32 + 0.24 * rand(),
          0.047 + 0.064 * rand() + 0.03 * deciduous,
        )
        trees.setColorAt(n++, tint)
      }
      trees.count = n
      if (n) addLayer(trees)
    }
}

// A small, tiling cluster of needles. Colour and gaps are coherent across
// scales, so the tree resolves to a softer silhouette as the mip level falls.
function needles() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = i * 0.8 - j * 0.6,
        v = j * 0.8 + i * 0.6
      const f =
        noise(u, v, 8) + 0.82 * noise(u, v, 4) + 0.48 * noise(u, v, 2) + 0.32 * noise(u, v, 1)
      const a = 4 * (i + n * j)
      pixels[a] = pixels[a + 1] = pixels[a + 2] = Math.min(255, Math.max(28, 141 + f * 72))
      pixels[a + 3] = 255 * smoothstep(f, -0.76, -0.07)
    }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function foliageMaterial() {
  return new T.MeshLambertMaterial({
    vertexColors: true,
    map: needles(),
    alphaTest: 0.55,
    alphaToCoverage: true,
    side: T.DoubleSide,
  })
}
