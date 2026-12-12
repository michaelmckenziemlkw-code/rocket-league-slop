import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { cars, preferences, finishes } from '../src/garage.js'

test('Garage remembers each finish independently and tolerates missing or corrupt storage', (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  let data = '{'
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (_, s) => (data = s),
    },
  })
  let prefs = preferences()
  assert.equal(prefs.active, cars[0])
  prefs.select(cars[1], 3)
  prefs.select(cars[2])
  assert.equal(prefs.finish, cars[2].finish)
  prefs = preferences()
  assert.equal(prefs.active, cars[2])
  prefs.select(cars[1])
  assert.equal(prefs.finish, 3)
  data = JSON.stringify({ id: 'missing', colors: { formula: finishes.length } })
  assert.equal(preferences().finish, cars[0].finish)
  delete globalThis.localStorage
  prefs = preferences()
  prefs.select(cars[2], 0)
  assert.equal(prefs.finish, 0)
})

test('All additional GLBs decode locally with credit metadata and metre-scale bodies', async () => {
  const text = await readFile('public/licenses/credits.txt', 'utf8')
  for (const car of cars.filter((c) => c.id !== 'car')) {
    const bytes = await readFile('public/art/' + car.id + '.glb')
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
    const credit = gltf.asset.extras
    assert.match(credit.license, /CC-BY-4.0/)
    assert.ok(text.includes(credit.source) && text.includes(credit.author))
    const { scene } = gltf
    const { position, _visibility: visibility } =
      scene.getObjectByName('Paint_1').geometry.attributes
    assert.ok(visibility?.normalized)
    assert.equal(visibility.count, position.count)
    let dark = 0,
      light = 0
    for (let i = 0; i < visibility.count; i++) {
      const v = visibility.getX(i)
      assert.ok(v >= 0 && v <= 1)
      if (v < 0.4) dark++
      if (v > 0.89) light++
    }
    assert.ok(dark > 0 && light > 0, car.name + ' must have both occluded and exposed surfaces')
    const body = new T.Box3().setFromObject(scene, true)
    assert.ok(body.max.z > 2 && body.min.z < -2 && body.max.z < 2.7)
    assert.ok(body.min.y > -0.005 && body.min.y < 0.14)
    assert.ok(body.max.y > 1 && body.max.y < 1.6)
    if (car.id === 'formula') continue
    // Compare each road tyre's ground contact centroid to the asphalt shader.
    const rubber = scene.getObjectByName('Rubber')
    const positions = rubber.geometry.attributes.position
    for (const dir of [-1, 1]) {
      const points = []
      for (let i = 0; i < positions.count; i++) {
        const v = new T.Vector3().fromBufferAttribute(positions, i).applyMatrix4(rubber.matrixWorld)
        if (v.y < 0.035 && v.x > 0 && dir * v.z > 0) points.push(v)
      }
      assert.ok(points.length)
      const mid = new T.Box3().setFromPoints(points).getCenter(new T.Vector3())
      const [x, z] = car.axles.slice(dir === 1 ? 0 : 2)
      assert.ok(Math.hypot(x - mid.x, z - mid.z) < 0.04, car.name + ' ' + mid.toArray())
    }
  }
})
