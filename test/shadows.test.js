import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { circuitShadows } from '../src/shadows.js'
import { presets } from '../src/weather.js'
import { fence, meshUniforms } from '../src/fence.js'

function setup(limit = 8192) {
  const scene = new T.Scene()
  const renderer = { shadowMap: {}, capabilities: { maxTextureSize: limit } }
  const shadows = circuitShadows(scene, renderer)
  shadows.configure(4096)
  return { scene, renderer, shadows }
}
const coords = (light, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(light.shadow.matrix)
function refresh(scene, light) {
  scene.updateMatrixWorld(true)
  light.shadow.updateMatrices(light)
}

test('the stationary map covers the entire 650 m straight, fencing and pit buildings in every sky', () => {
  const { scene, shadows } = setup()
  for (const [key, preset] of Object.entries(presets)) {
    shadows.select(new T.Vector3(...preset.direction).normalize())
    refresh(scene, shadows.sun)
    for (const z of [-405, -342, -80, 162, 245])
      for (const x of [-28, -9, 9.5, 26])
        for (const y of [0, 5, 22]) {
          const uv = coords(shadows.sun, x, y, z)
          assert.ok(
            uv.toArray().every((n) => n > 0 && n < 1),
            key + ' ' + [x, y, z] + ' ' + uv.toArray(),
          )
        }
  }
})

test('camera motion only updates local shadows and keeps them aligned to whole texels', () => {
  const { scene, renderer, shadows } = setup()
  const { sun, detail } = shadows
  shadows.select(new T.Vector3(...presets.sunset.direction).normalize())
  refresh(scene, detail)
  refresh(scene, sun)
  const fixed = sun.shadow.matrix.clone()
  const origin = coords(detail, 0, 0, 0)
  renderer.shadowMap.needsUpdate = detail.shadow.needsUpdate = sun.shadow.needsUpdate = false
  shadows.follow(new T.Vector3(3, 1, 6))
  assert.equal(renderer.shadowMap.needsUpdate, false)
  for (const position of [
    [-21, 39, -335],
    [23, 4, 155],
    [-4, 3.99, 76.01],
  ]) {
    const p = new T.Vector3(...position)
    shadows.follow(p)
    refresh(scene, detail)
    refresh(scene, sun)
    assert.equal(sun.shadow.needsUpdate, false)
    assert.ok(fixed.equals(sun.shadow.matrix))
    assert.ok(detail.shadow.needsUpdate)
    const delta = coords(detail, 0, 0, 0).sub(origin)
    for (const d of [delta.x, delta.y]) {
      const pixels = d * 4096
      assert.ok(Math.abs(Math.round(pixels) - pixels) < 1e-6)
    }
    // Even the outside of the transition stays inside the detail map.
    assert.ok(p.distanceTo(detail.target.position) + 21 < 30)
  }
})

test('shadow buffers respect hardware limits and release replaced textures', () => {
  const { shadows } = setup(4096)
  const { shadow: wide } = shadows.sun
  const { shadow: local } = shadows.detail
  assert.deepEqual(wide.mapSize.toArray(), [1024, 4096])
  assert.deepEqual(local.mapSize.toArray(), [4096, 4096])
  let freed = 0
  wide.map = local.map = {
    dispose() {
      freed++
    },
  }
  shadows.configure(4096)
  assert.equal(freed, 0)
  shadows.configure(1024)
  assert.equal(freed, 2)
  assert.equal(wide.map, null)
  assert.equal(local.map, null)
})

test('projected chain link pattern follows panel dimensions and visible texture tiling', () => {
  const map = new T.Texture()
  map.repeat.set(10, 9)
  const u = meshUniforms({ map, opacity: 0.63 })
  assert.equal(u.fenceMask.value, map)
  assert.equal((u.fenceRepeat.value.x * fence.section) / fence.panels, 10)
  assert.equal(u.fenceRepeat.value.y * fence.height, 9)
  assert.deepEqual(u.fenceBounds.value.toArray().slice(0, 2), [-342, 162])
  assert.deepEqual(u.fenceSides.value.toArray(), [-8.95, 9.45])
})

test('Wide sun shadow reaches the whole skidpad and returns to the pit straight', () => {
  const { scene, shadows } = setup()
  for (const preset of Object.values(presets)) {
    const dir = new T.Vector3(...preset.direction).normalize()
    shadows.select(dir, true)
    refresh(scene, shadows.sun)
    for (let i = 0; i < 64; i++) {
      const a = (i * Math.PI) / 32
      const uv = coords(shadows.sun, 102 * Math.sin(a), 12, 102 * Math.cos(a))
      assert.ok(uv.toArray().every((v) => v > 0 && v < 1))
    }
    shadows.select(dir)
    refresh(scene, shadows.sun)
    assert.ok(
      coords(shadows.sun, 0, 0, -308)
        .toArray()
        .every((v) => v > 0 && v < 1),
    )
  }
})
