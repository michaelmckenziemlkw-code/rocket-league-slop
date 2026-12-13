import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { hill, terrain } from '../src/landscape.js'
import { presets } from '../src/weather.js'

test('the entire paved rectangle remains clear, including the last triangles at the ends', () => {
  const mesh = terrain(new T.Texture())
  const { position, normal } = mesh.geometry.attributes
  // Check all triangles whose XZ bounds overlap the 44 x 650 m asphalt.
  const index = mesh.geometry.index.array
  let inside = 0
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    const x = position.getX(a),
      z = position.getZ(a)
    if (
      Math.max(x, position.getX(b), position.getX(c)) < -28 ||
      Math.min(x, position.getX(b), position.getX(c)) > 16 ||
      Math.max(z, position.getZ(b), position.getZ(c)) < -405 ||
      Math.min(z, position.getZ(b), position.getZ(c)) > 245
    )
      continue
    inside++
    for (const j of [a, b, c]) {
      assert.ok(position.getY(j) < -0.08)
      assert.ok(normal.getY(j) > 0.99)
    }
  }
  assert.ok(inside > 0)
})

test('relief has overlapping ridges in both directions and leaves a gap for the setting sun', () => {
  for (const sign of [-1, 1]) {
    let highest = 0,
      drop = 0
    for (let d = 250; d < 1500; d += 5) {
      const h = hill(sign * 0.2 * d, sign * d)
      highest = Math.max(highest, h)
      drop = Math.max(drop, highest - h)
    }
    assert.ok(highest > 140)
    assert.ok(drop > 20)
  }
  const [x, y, z] = presets.sunset.direction
  for (let d = 100; d < 1450; d += 10) assert.ok(hill(x * d, z * d) < y * d)
})

test('the reflection probe sees no underlying terrain triangle at the grid', () => {
  const mesh = terrain(new T.Texture())
  const probe = new T.Raycaster(new T.Vector3(0, 1.02, 0))
  for (const x of [-2, 0, 2]) {
    probe.ray.direction.set(x, -1, 1).normalize()
    assert.equal(probe.intersectObject(mesh).length, 0)
  }
  probe.ray.direction.set(31, -1, 0).normalize()
  assert.equal(probe.intersectObject(mesh).length, 1)
})

test('No triangle of the circular proving ground terrain crosses the skidpad surface', () => {
  const geo = terrain(new T.Texture(), true).geometry
  const p = geo.attributes.position,
    idx = geo.index.array
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2]
    const x = Math.max(
      0,
      Math.min(p.getX(a), p.getX(b), p.getX(c)),
      -Math.max(p.getX(a), p.getX(b), p.getX(c)),
    )
    const z = Math.max(
      0,
      Math.min(p.getZ(a), p.getZ(b), p.getZ(c)),
      -Math.max(p.getZ(a), p.getZ(b), p.getZ(c)),
    )
    if (Math.hypot(x, z) <= 101) assert.ok(Math.max(p.getY(a), p.getY(b), p.getY(c)) < -0.08)
  }
})
