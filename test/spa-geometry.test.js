import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SPA_START,
  SPA_JOIN,
  SPA_END,
  SPA_FINISH,
  spaPoint,
  spaProject,
  spaHeight,
  spaSurface,
} from '../src/drive/spa.js'
import { crossfall, kerbs, profile, sections } from '../src/drive/spa-data.js'

function near(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected} ± ${tolerance}`)
}

test('Spa grid matches pit walls and timing line, projection preserves end clearance', () => {
  for (const s of [SPA_START, -50, 0, 100, SPA_JOIN]) {
    const p = spaPoint(s, 1.35)
    near(p.z, s - 6)
    near(p.x, 1.35)
    near(p.y, 0)
    near(p.yaw, 0)
    near(p.grade, 0)
    near(p.bank, 0)
    near(p.halfWidth, 7.15)
    near(p.left, 9)
    near(p.right, 8.69)
  }
  for (const [s, ds] of [
    [SPA_START, -4.5],
    [SPA_END, 2.75],
  ]) {
    const p = spaPoint(s, 2)
    const q = spaProject(p.x + ds * p.dx, p.z + ds * p.dz)
    near(q.s, s)
    near(q.lateral, 2)
    near(q.along, ds)
  }
  assert.ok(SPA_END - SPA_FINISH >= 250)
})

test('Station and world coordinates round-trip at the walls, kerbs and both arms of La Source', () => {
  // Avoid only sampling alignment knots. Distance to the local cusp must
  // stay positive even at the inside of the hairpin.
  for (let s = SPA_START + 0.013; s <= SPA_END; s += 0.37) {
    const a = spaPoint(s)
    assert.ok(a.halfWidth + a.kerbLeft <= a.apronLeft && a.apronLeft <= a.left)
    assert.ok(a.halfWidth + a.kerbRight <= a.apronRight && a.apronRight <= a.right)
    for (const l of [
      a.left,
      a.halfWidth + a.kerbLeft / 2,
      0,
      -a.halfWidth - a.kerbRight / 2,
      -a.right,
    ]) {
      assert.ok(1 - l * a.curvature > 0.2)
      const p = spaPoint(s, l)
      const q = spaProject(p.x, p.z)
      near(q.s, s)
      near(q.lateral, l)
      near(q.along, 0)
      near(spaHeight(p.x, p.z), p.y)
    }
  }
})

test('Centreline, vertical transitions and bank are smooth and reproduce the measured sequence', () => {
  for (let s = SPA_JOIN; s < SPA_END - 1; s += 0.41) {
    const a = spaPoint(s),
      b = spaPoint(s + 0.001)
    near(Math.hypot(b.x - a.x, b.z - a.z), 0.001, 1e-8)
    near((b.y - a.y) / 0.001, a.grade, 2e-6)
    near((b.yaw - a.yaw) / 0.001, a.curvature, 3e-6)
    assert.ok(Math.abs(a.grade) < 0.155 && Math.abs(a.bank) < 0.08)
  }
  const h = 0.0001
  for (const [s] of [...profile, ...crossfall, ...sections]) {
    if (s >= SPA_END) continue
    for (const l of [-5, 0, 5]) {
      const c = spaPoint(s, l),
        a = spaPoint(s - h, l),
        b = spaPoint(s + h, l)
      near((b.y - c.y) / h, (c.y - a.y) / h, 1e-5)
    }
  }
  const bottom = spaPoint(928)
  near(spaPoint(247).y - bottom.y, 34.2, 0.15)
  near(bottom.grade, 0, 0.001)
  near(spaPoint(1033).grade, 0.15, 0.002)
  near(spaPoint(1550).y - bottom.y, 41.8, 0.2)
  for (const [s, r] of [
    [247, -13],
    [914, 152],
    [1020, -109],
    [1150, 141],
  ]) {
    const p = spaPoint(s)
    near(1 / p.curvature, r, 1)
    assert.ok(p.bank * p.curvature < 0)
  }
})

test('Kerbs have rounded edges, taper to zero, and lose grip relative to asphalt', () => {
  for (const [start, end, side, width, peak] of kerbs) {
    const s = (start + end) / 2
    const a = spaPoint(s)
    const edge = a.halfWidth
    function rise(d) {
      const l = side * (edge + d)
      const p = spaPoint(s, l)
      return spaHeight(p.x, p.z) - a.y - l * a.bank
    }
    near(rise(0), 0)
    near(rise(width), 0)
    near(rise(0.0001), 0)
    near(rise(width - 0.0001), 0)
    const middle = rise(width * 0.56)
    assert.ok(middle > peak * 0.85 && middle < peak + 1e-7)
    const p = spaPoint(s, side * (edge + width / 2))
    assert.equal(spaSurface(s, p.lateral), 'kerb')
    assert.ok(spaHeight.grip(p.x, p.z) < spaHeight.grip(a.x, a.z))
    for (const t of [start + 0.02, end - 0.02]) {
      const b = spaPoint(t)
      const w = side === 1 ? b.kerbLeft : b.kerbRight
      near(spaPoint(t, side * (b.halfWidth + 0.5 * w)).rise, 0)
    }
  }
  assert.equal(spaSurface(250, 32), 'gravel')
  assert.equal(spaSurface(540, 15), 'grass')
  assert.equal(spaSurface(1150, 20), 'apron')
})
