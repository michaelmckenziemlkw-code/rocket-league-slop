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

test('997 preserves triangles, steers calipers with hubs and rotates tyres independently', async () => {
  const { chassis } = await import('../src/drive/chassis.js')
  const { createCar } = await import('../src/drive/gt3.js')
  const bytes = await readFile('public/art/gt3.glb')
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(Uint8Array.from(bytes).buffer, '')
  const count = (o) => {
    let total = 0
    o.traverse((obj) => {
      if (obj.isMesh) total += obj.geometry.index.count
    })
    return total
  }
  const old = count(scene),
    root = new T.Group(),
    matrix = new T.Matrix4()
  const { holder, pose } = chassis(scene, cars[1].axles, root, { uVehicleFrame: { value: matrix } })
  root.add(holder)
  assert.equal(count(holder), old)
  const s = createCar()
  s.wheels[0].steer = 0.2
  s.wheels[0].spin = 1
  pose(s, 3, -185, 0.5)
  root.updateMatrixWorld()
  assert.ok(new T.Vector3(3, 0, -185).applyMatrix4(matrix).length() < 1e-8)
  const hubs = holder.children.slice(1)
  assert.equal(hubs.length, 4)
  for (const [i, hub] of hubs.entries()) {
    const rim = hub.children[0]
    assert.equal(hub.rotation.y, i ? 0 : 0.2)
    assert.equal(rim.rotation.x, i ? 0 : 1)
    assert.ok(hub.children.some((c) => c.material?.name === 'Yellow'))
    const tyre = rim.children.find((c) => c.material.name === 'Rubber')
    const attr = tyre.geometry.attributes.position
    const point = new T.Vector3()
    for (let j = 0; j < tyre.geometry.index.count; j += 43) {
      point.fromBufferAttribute(attr, tyre.geometry.index.getX(j)).applyMatrix4(tyre.matrix)
      assert.ok(Math.abs(point.x) < 0.2 && Math.hypot(point.y, point.z) < 0.36)
    }
  }
  s.heave = 0.012
  s.wheels[0].hub = 0.036
  s.wheels[0].road = 0.05
  const restY = scene.position.y
  pose(s)
  assert.ok(Math.abs(scene.position.y - restY - 0.012) < 1e-7)
  assert.equal(hubs[0].position.y, 0.356 + 0.036)
  assert.equal(hubs[1].position.y, 0.356)
  pose()
  assert.equal(hubs[0].position.y, 0.356)
  assert.equal(scene.position.y, restY)
  assert.ok(matrix.equals(new T.Matrix4()))
  assert.equal(hubs[0].children[0].rotation.x, 0)
})

test('997 lamps mirror across the body and reset to position lights after braking', async () => {
  const { lensUV, runningIntensity } = await import('../src/tailLights.js')
  const { chassis } = await import('../src/drive/chassis.js')
  const mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ name: 'RedLamp' }))
  mesh.geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.6, 0.7, -2, 0.6, 0.7, -2], 3),
  )
  lensUV(mesh)
  const uv = mesh.geometry.attributes.uv
  assert.equal(uv.getX(0), uv.getX(1))
  assert.equal(uv.getY(0), uv.getY(1))
  const { pose } = chassis(
    new T.Group().add(mesh),
    cars.find((c) => c.id === 'gt3').axles,
    new T.Group(),
    { uVehicleFrame: { value: new T.Matrix4() } },
  )
  pose({ brake: 1, wheels: Array.from({ length: 4 }, () => ({ steer: 0, spin: 0 })) })
  assert.ok(mesh.material.emissiveIntensity > runningIntensity * 4)
  pose()
  assert.equal(mesh.material.emissiveIntensity, runningIntensity)
})
