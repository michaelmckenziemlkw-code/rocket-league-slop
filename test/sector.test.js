import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { spaHeight, spaPoint, SPA_END, SPA_FINISH, SPA_START } from '../src/drive/spa.js'
import { newTrial, stepTrial, offset } from '../src/drive/trial.js'
import { sectorStep, sectorCamera } from '../src/drive/sector.js'
import { createRibbon } from '../src/drive/ribbon.js'
import { sector } from '../scripts/sector.mjs'
import { circuitShadows } from '../src/shadows.js'
import { presets } from '../src/weather.js'

test('Standing starts reach Kemmel, load up in Eau Rouge and unload on the crest', () => {
  for (const wet of [0, 0.5, 1]) {
    const result = sector(wet)
    assert.ok(result.finish && !result.hit && !result.invalid && result.deviation < 3)
    assert.ok(result.max > 16 && result.min < 13.6 && result.min > 8)
    assert.ok(result.highAt > 935 && result.highAt < 1000)
    assert.ok(result.lowAt > 1070 && result.lowAt < 1175)
  }
})
test('All road triangles face up and match the actual tyre surface, including kerbs', () => {
  let vertices = 0,
    triangles = 0,
    maxError = 0
  for (const mesh of createRibbon().children) {
    const g = mesh.geometry,
      p = g.attributes.position
    const idx = g.index.array
    vertices += p.count
    triangles += idx.length / 3
    for (let i = 0; i < p.count; i++) {
      const error = Math.abs(spaHeight(p.getX(i), p.getZ(i)) - p.getY(i))
      assert.ok(error < 0.00002)
    }
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i],
        b = idx[i + 1],
        c = idx[i + 2]
      const normalY =
        (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
        (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))
      assert.ok(normalY > 0)
      const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3
      const z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3
      const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3
      maxError = Math.max(maxError, Math.abs(y - spaHeight(x, z)))
    }
  }
  assert.ok(vertices > 0 && triangles > 0 && maxError < 0.002)
})
function place(station, offset) {
  const t = newTrial('spa'),
    p = spaPoint(station, offset)
  Object.assign(t.car, { x: p.x, z: p.z, yaw: p.yaw, heave: p.y })
  t.started = true
  t.station = station
  return t
}
test('An off-track line forfeits the record without a collision or automatic recovery', () => {
  const t = place(1050, 12)
  sectorStep(t, offset)
  assert.ok(t.invalid && !t.impact)
  const p = spaPoint(SPA_FINISH + 0.01)
  Object.assign(t.car, { x: p.x, z: p.z, yaw: p.yaw })
  t.time = 55
  t.station = SPA_FINISH - 0.01
  sectorStep(t, offset)
  assert.ok(t.invalid && t.result > 54 && t.result < 55)
})
test('Visible end blocks and the inside wall at La Source stop all subsequent motion', () => {
  for (const t of [place(SPA_START + 1, 0), place(SPA_END - 1, 0), place(252, -9.28)]) {
    sectorStep(t, offset)
    assert.ok(t.impact)
    const before = structuredClone(t)
    stepTrial(t, { gas: 1 })
    assert.deepEqual(t, before)
  }
})
test('Follow camera and wide shadow remain over the sector at all elevations', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const renderer = { shadowMap: {}, capabilities: { maxTextureSize: 4096 } }
  const shadows = circuitShadows(scene, renderer)
  shadows.configure(2048)
  for (const preset of Object.values(presets)) {
    shadows.select(new T.Vector3(...preset.direction).normalize(), false, true)
    for (let s = 0; s < SPA_END; s += 10) {
      const { car } = place(s, 0)
      sectorCamera(camera, car, car.x, car.z, car.yaw, 8)
      const pos = camera.position
      assert.ok(pos.y > spaHeight(pos.x, pos.z) + 2)
      shadows.follow(pos)
      scene.updateMatrixWorld(true)
      const wide = shadows.sun
      wide.shadow.updateMatrices(wide)
      const p = spaPoint(Math.min(SPA_END, s + 160))
      const uv = new T.Vector3(p.x, p.y, p.z).applyMatrix4(wide.shadow.matrix)
      assert.ok(uv.toArray().every((n) => n > 0 && n < 1))
    }
  }
})
