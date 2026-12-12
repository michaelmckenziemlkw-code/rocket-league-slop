import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildForest } from '../src/forest.js'
import { frameStats, normalize, profiles, profileOf } from '../src/graphics.js'

test('all profiles survive storage and validation unchanged', () => {
  for (const [name, values] of Object.entries(profiles)) {
    const saved = normalize(JSON.parse(JSON.stringify(values)))
    assert.equal(profileOf(saved), name)
    assert.deepEqual(saved, values)
  }
  assert.deepEqual(normalize(null), profiles.High)
  assert.deepEqual(normalize({ fog: 'bad', scale: Infinity, extra: 7 }), profiles.High)
  const custom = normalize({ fog: -1, distance: 3000, scale: 67, shadows: 9 })
  assert.deepEqual(custom, { ...profiles.High, fog: 0, distance: 1800, scale: 65, shadows: 3 })
  assert.equal(profileOf(custom), undefined)
})

test('FPS uses elapsed time and the slowest percentile waits for 100 samples', () => {
  assert.equal(frameStats([]), null)
  const times = Array(99).fill(10)
  assert.equal(frameStats(times).low, null)
  times.push(100)
  assert.deepEqual(frameStats(times), { fps: 62.5, avg: 100000 / 1090, low: 10, ms: 100 })
  times.push(...Array(99).fill(10), 50)
  assert.equal(frameStats(times).low, 2000 / 150)
  assert.equal(times.at(-1), 50)
})

test('forest thinning is reversible, with stable bounds for every instance layer', () => {
  const scene = new T.Scene()
  const forest = buildForest(scene, { verge: new T.Texture() })
  const layers = []
  scene.traverse((mesh) => {
    if (mesh.isInstancedMesh) layers.push([mesh, mesh.count])
  })
  assert.ok(layers.length > 1)
  for (const fraction of [0, 0.4, 0.85, 1]) {
    forest.density(fraction)
    for (const [mesh, total] of layers) {
      assert.equal(mesh.count, Math.round(total * fraction))
      assert.ok(mesh.boundingSphere.radius > 0)
    }
  }
})
