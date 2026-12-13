import * as T from 'three'
import { SPA_START, SPA_JOIN, SPA_END, spaPoint } from './spa.js'

const { min, max, sin, cos, floor } = Math
const { smoothstep, lerp } = T.MathUtils
const pitch = 5

// The terrain is an underlay. Reserve a 5 m grid around both arms of La Source,
// spacing vertices progressively further apart outside the whole road corridor.
function axis(lo, hi) {
  const start = pitch * floor((lo - 80) / pitch)
  const end = pitch * Math.ceil((hi + 80) / pitch)
  const grid = []
  for (let t = start; t <= end; t += pitch) grid.push(t)
  const offset = grid.length
  for (let i = 1; grid.at(-1) < end + 1800; i++) {
    const d = pitch * i + 0.19 * i * i
    grid.unshift(start - d)
    grid.push(end + d)
  }
  const pad = (grid.length - offset) / 2
  // Inverse of the grid spacing. Exact integer cell boundaries matter only
  // inside the clearance area, which lies entirely in the uniform grid.
  function find(x) {
    const d = max(start - x, x - end, 0)
    const n = (Math.sqrt(pitch * pitch + 0.76 * d) - pitch) / 0.38
    return pad + (x < start ? -n : x > end ? offset - 1 + n : (x - start) / pitch)
  }
  return { grid, find }
}

// Limit every corner of every terrain triangle near the racing surface.
// A clearance based on nearest centreline alone would fail in the hairpin,
// on the inside of a bend and at the wider edges of gravel traps.
function bench(xs, zs, samples) {
  const nx = xs.grid.length
  const n = nx * zs.grid.length
  const dist = new Float32Array(n).fill(200)
  const ceiling = new Float32Array(n).fill(Infinity)
  const h = new Float32Array(n)
  const w = new Float32Array(n)
  const clear = new Float32Array(n).fill(1)
  for (const p of samples) {
    const flat = p.s <= SPA_JOIN
    const l = flat ? 16 : p.left
    const r = flat ? 28 : p.right
    const reach = 95 + max(l, r)
    const end = xs.find(p.x + reach)
    const far = zs.find(p.z + reach)
    const c = cos(p.yaw)
    const d = sin(p.yaw)
    for (let j = Math.ceil(zs.find(p.z - reach)); j <= far; j++) {
      const dz = zs.grid[j] - p.z
      for (let i = Math.ceil(xs.find(p.x - reach)); i <= end; i++) {
        const dx = xs.grid[i] - p.x
        const u = min(l, max(-r, c * dx - d * dz))
        const range = Math.sqrt((dx - u * c) ** 2 + (dz + u * d) ** 2)
        if (range > 95) continue
        const k = j * nx + i
        const level = p.y + p.bank * u
        if (range < 11) ceiling[k] = min(ceiling[k], level - 0.32)
        if (range < dist[k]) {
          dist[k] = range
          // Keep the pit complex, the interior of the hairpin and the
          // terraces clear, then let the tree line close in along Kemmel.
          const verge =
            p.s < 365 ? 30 : p.s < 910 ? (u < 0 ? 59 : 37) : p.s < 1175 ? (u < 0 ? 14 : 39) : 9
          clear[k] = smoothstep(range, verge, verge + 10)
        }
        // Blend elevations behind barriers, also where neighbouring sections
        // overlap in plan but the road has already dropped several metres.
        const f = (1 - range / 95) ** 2 / (81 + range * range)
        h[k] += f * level
        w[k] += f
      }
    }
  }
  return { h, w, dist, clear, ceiling }
}

export function valley() {
  const samples = []
  for (let s = SPA_START; s <= SPA_END; s += 2) samples.push(spaPoint(s))
  const bounds = (key) => samples.map((p) => p[key])
  const xs = axis(min(...bounds('x')), max(...bounds('x')))
  const zs = axis(min(...bounds('z')), max(...bounds('z')))
  const { h, w, dist, clear, ceiling } = bench(xs, zs, samples)
  const geo = new T.BufferGeometry()
  const n = h.length
  const pos = new T.BufferAttribute(new Float32Array(n * 3), 3)
  const color = new T.BufferAttribute(new Float32Array(n * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(n * 2), 2)
  const ground = new T.Color(0x9aaa77)
  const canopy = new T.Color(0x3e512f)
  const tint = new T.Color()
  const valleys = samples.filter((_, i) => i % 45 === 0)
  const indices = []
  const nx = xs.grid.length
  for (let j = 0; j < zs.grid.length; j++) {
    const z = zs.grid[j]
    for (let i = 0; i < nx; i++) {
      const x = xs.grid[i]
      const k = j * nx + i
      const d = dist[k]
      let near = Infinity
      let level = 0
      let sum = 0
      for (const p of valleys) {
        const r2 = (p.x - x) ** 2 + (p.z - z) ** 2
        near = min(near, r2)
        const f = 1 / (r2 + 16000) ** 2
        level += p.y * f
        sum += f
      }
      const radius = Math.sqrt(near)
      const rise = min(135, radius * 0.168) * smoothstep(radius, 30, 140)
      const folds =
        0.35 * sin(z / 246 + sin(x / 163)) +
        0.27 * cos((x - z * 0.7) / 121) +
        0.13 * sin(x / 63 + cos(z / 47)) +
        0.052 * sin(z / 28 + x / 33)
      const mountain = level / sum + rise * (1 + folds)
      const shelf = w[k] ? h[k] / w[k] - 0.58 : mountain
      const y = min(ceiling[k], lerp(shelf, mountain, smoothstep(d, 9, 94)))
      const patches = sin(x / 94 + cos(z / 70)) + sin(z / 89 + x / 49) + 0.44 * sin(z / 24)
      const cover = clear[k] * lerp(1, smoothstep(patches, -1.7, -0.25), smoothstep(d, 120, 195))
      clear[k] = cover
      const light = 1 + 0.13 * cos(x / 12 + sin(z / 13)) + 0.12 * sin(z / 31)
      tint.copy(ground).lerp(canopy, cover).multiplyScalar(light)
      pos.setXYZ(k, x, y, z)
      uv.setXY(k, (x + 0.33 * z) / 11, (z - 0.33 * x) / 11)
      color.setXYZ(k, tint.r, tint.g, tint.b)
      if (j && i) indices.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k)
    }
  }
  geo.setAttribute('position', pos)
  geo.setAttribute('color', color)
  geo.setAttribute('uv', uv)
  geo.setIndex(indices)
  geo.computeVertexNormals()

  // Use the rendered triangles for planting. Interpolating a different
  // height field leaves trunks suspended above steep cuttings.
  function sample(x, z) {
    const i = min(nx - 2, max(0, floor(xs.find(x))))
    const j = min(zs.grid.length - 2, max(0, floor(zs.find(z))))
    const u = (x - xs.grid[i]) / (xs.grid[i + 1] - xs.grid[i])
    const v = (z - zs.grid[j]) / (zs.grid[j + 1] - zs.grid[j])
    const a = i + j * nx
    const b = a + nx
    const mix = (h0, h1, h2, h3) =>
      u + v <= 1
        ? h0 + u * (h1 - h0) + v * (h2 - h0)
        : h3 + (1 - u) * (h2 - h3) + (1 - v) * (h1 - h3)
    const y = mix(pos.getY(a), pos.getY(a + 1), pos.getY(b), pos.getY(b + 1))
    const cover = mix(clear[a], clear[a + 1], clear[b], clear[b + 1])
    const distance = mix(dist[a], dist[a + 1], dist[b], dist[b + 1])
    return { y, cover, distance }
  }
  return { geo, sample }
}
