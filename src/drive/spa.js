// Plan, grade, banking, strips and contact all use the same station s.
// Horizontal chainage (m), lateral positive to the driver's left, yaw in rad.
import { SPA_START, SPA_END, bends, profile, crossfall, sections, kerbs } from './spa-data.js'
export { SPA_START, SPA_END, SPA_FINISH, SPA_JOIN } from './spa-data.js'

const { min, max, abs, sin, cos, floor } = Math
const clamp = (x, a, b) => min(b, max(a, x))
const smooth = (t) => t * t * (3 - 2 * t)

function span(table, s) {
  let lo = 0,
    hi = table.length - 1
  while (hi > lo + 1) {
    const m = (lo + hi) >> 1
    if (s >= table[m][0]) lo = m
    else hi = m
  }
  return lo
}

function curve(s) {
  if (s <= bends[0][0] || s >= bends.at(-1)[0]) return 0
  const i = span(bends, s),
    a = bends[i],
    b = bends[i + 1]
  return (a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0])) / 1000
}

function cubic(a, b, da, db, t) {
  return a + (b - a) * smooth(t) + t * (1 - t) * (da * (1 - t) - db * t)
}
function derivative(a, b, da, db, t) {
  return 6 * (b - a) * t * (1 - t) + da * (1 - t) * (1 - 3 * t) + db * t * (3 * t - 2)
}

// Integrate curvature once. Half-metre samples with unit tangent Hermite
// interpolation keep direction continuous, also between graphics vertices.
const samples = []
let x = 0,
  z = SPA_START - 6,
  yaw = 0
for (let s = SPA_START; s <= SPA_END; s += 0.5) {
  const k = curve(s),
    k1 = curve(s + 0.5)
  samples.push({ x, z, yaw, k, dx: sin(yaw), dz: cos(yaw) })
  const mid = yaw + (3 * k + k1) / 16
  const next = yaw + (k + k1) / 4
  x += (sin(yaw) + 4 * sin(mid) + sin(next)) / 12
  z += (cos(yaw) + 4 * cos(mid) + cos(next)) / 12
  yaw = next
}

function plan(p, s) {
  const index = (s - SPA_START) * 2
  const i = clamp(floor(index), 0, samples.length - 2)
  const t = index - i,
    a = samples[i],
    b = samples[i + 1]
  p.s = s
  p.x = cubic(a.x, b.x, a.dx / 2, b.dx / 2, t)
  p.z = cubic(a.z, b.z, a.dz / 2, b.dz / 2, t)
  p.curvature = a.k + t * (b.k - a.k)
  p.yaw = a.yaw + (t * (a.k + p.curvature)) / 4
  p.dx = sin(p.yaw)
  p.dz = cos(p.yaw)
}

// A coarse index only supplies the initial station. Newton projection uses
// the smooth tangent and curvature. No dependence on previous wheel queries.
const candidates = []
for (let i = 0; i < samples.length - 1; i += 16) candidates.push(i)
candidates.push(samples.length - 1)
const grid = new Map()
const cell = 32
const key = (i, j) => i * 8192 + j
for (const n of candidates) {
  const { x, z } = samples[n]
  const a = floor(x / cell),
    b = floor(z / cell)
  for (let i = a - 3; i <= a + 3; i++)
    for (let j = b - 3; j <= b + 3; j++) {
      const id = key(i, j)
      if (!grid.has(id)) grid.set(id, [])
      grid.get(id).push(n)
    }
}

function project(p, x, z) {
  let best = Infinity,
    start = 0
  const indices = grid.get(key(floor(x / cell), floor(z / cell))) || candidates
  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i],
      q = samples[idx]
    const d = (x - q.x) ** 2 + (z - q.z) ** 2
    if (d < best) {
      best = d
      start = idx
    }
  }
  let s = SPA_START + start / 2
  for (let i = 0; ; i++) {
    plan(p, s)
    const u = x - p.x,
      v = z - p.z
    p.lateral = u * p.dz - v * p.dx
    p.along = u * p.dx + v * p.dz
    if (abs(p.along) < 1e-8 || i >= 5) break
    const ds = p.along / max(0.1, 1 - p.curvature * p.lateral)
    const next = clamp(s + clamp(ds, -6, 6), SPA_START, SPA_END)
    if (next === s) break
    s = next
  }
}

function dimensions(p) {
  const s = p.s,
    i = span(sections, s),
    a = sections[i],
    b = sections[i + 1]
  const t = smooth(clamp((s - a[0]) / (b[0] - a[0]), 0, 1))
  p.halfWidth = a[1] + t * (b[1] - a[1])
  p.left = a[2] + t * (b[2] - a[2])
  p.right = a[3] + t * (b[3] - a[3])
  p.apronLeft = a[4] + t * (b[4] - a[4])
  p.apronRight = a[5] + t * (b[5] - a[5])
  p.kerbLeft = p.kerbRight = p.rise = 0
  for (let j = 0; j < kerbs.length; j++) {
    const k = kerbs[j]
    if (s < k[0] || s >= k[1]) continue
    const taper = smooth(min(1, (s - k[0]) / 4, (k[1] - s) / 4))
    const width = k[3] * taper
    if (k[2] > 0) p.kerbLeft = width
    else p.kerbRight = width
    const edge = k[2] * p.lateral - p.halfWidth
    if (edge > 0 && edge < width) {
      // Rounded shoulders and a shallow longitudinal relief on each rib.
      const u = edge / width
      const shape = smooth(min(1, u / 0.56, (1 - u) / 0.44))
      p.rise = k[4] * taper * taper * shape * (0.93 - 0.07 * cos(s * Math.PI * 2))
    }
  }
}

// Shape-preserving Hermite slopes. Zero at each local extremum.
const rates = crossfall.map(([s, value], i) => {
  if (i === 0 || i === crossfall.length - 1) return 0
  const a = crossfall[i - 1],
    b = crossfall[i + 1]
  const l = (value - a[1]) / (s - a[0]),
    r = (b[1] - value) / (b[0] - s)
  return l * r > 0 ? (2 * l * r) / (l + r) : 0
})
function height(p) {
  const s = p.s
  if (s <= profile[0][0]) {
    p.y = p.grade = p.bank = 0
    return 0
  }
  const i = span(profile, s),
    a = profile[i],
    b = profile[i + 1]
  const h = b[0] - a[0],
    t = (s - a[0]) / h
  const da = h * a[2] * 0.01,
    db = h * b[2] * 0.01
  const y = cubic(a[1], b[1], da, db, t)
  p.grade = derivative(a[1], b[1], da, db, t) / h
  const j = span(crossfall, s),
    l = crossfall[j],
    r = crossfall[j + 1]
  const d = r[0] - l[0]
  p.bank = cubic(l[1], r[1], rates[j] * d, rates[j + 1] * d, (s - l[0]) / d) / 100
  p.y = y + p.bank * p.lateral + p.rise
  return p.y
}

function finish(p) {
  dimensions(p)
  height(p)
  p.x += p.lateral * p.dz
  p.z -= p.lateral * p.dx
  return p
}
export function spaPoint(s, lateral = 0) {
  const p = { lateral, along: 0 }
  plan(p, clamp(s, SPA_START, SPA_END))
  return finish(p)
}
export function spaProject(x, z) {
  const p = {}
  project(p, x, z)
  return finish(p)
}
function surface(p) {
  const a = p.lateral,
    d = abs(a) - p.halfWidth
  if (d <= 0) return 'tarmac'
  if (d < (a > 0 ? p.kerbLeft : p.kerbRight)) return 'kerb'
  if (abs(a) <= (a > 0 ? p.apronLeft : p.apronRight)) return 'apron'
  if (a > 0 && ((p.s >= 228 && p.s < 420) || (p.s >= 970 && p.s < 1110))) return 'gravel'
  return 'grass'
}

const scratch = {}
export function spaSurface(s, lateral) {
  scratch.s = s
  scratch.lateral = lateral
  dimensions(scratch)
  return surface(scratch)
}
export function spaHeight(x, z) {
  project(scratch, x, z)
  dimensions(scratch)
  return height(scratch)
}
const grip = { tarmac: 1, kerb: 0.87, apron: 0.92, grass: 0.47, gravel: 0.57 }
spaHeight.grip = (x, z) => {
  project(scratch, x, z)
  dimensions(scratch)
  return grip[surface(scratch)]
}
