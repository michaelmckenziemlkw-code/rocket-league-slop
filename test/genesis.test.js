import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import * as T from 'three'
import { cameraRig, views } from '../src/camera.js'
import { presets } from '../src/weather.js'

function rig() {
  globalThis.window = new EventTarget()
  globalThis.matchMedia = () => ({ matches: false })
  const camera = new T.PerspectiveCamera(32, 16 / 9, 0.055, 1450)
  const canvas = Object.assign(new EventTarget(), { clientHeight: 720 })
  const control = cameraRig(camera, canvas, () => {})
  control.preset(0, false)
  return { camera, control }
}

test('All pairs of preset cameras stay above the ground and outside the car', () => {
  const { camera, control } = rig()
  for (let i = 0; i < views.length; i++)
    for (let j = 0; j < views.length; j++) {
      control.preset(i, false)
      control.preset(j)
      for (let frame = 0; frame < 60; frame++) {
        control.update(1 / 60)
        const { x, y, z } = camera.position
        assert.ok(y > 0.15)
        assert.ok(Math.abs(x) > 1.2 || Math.abs(z) > 2.25 || y > 1.2)
      }
      assert.ok(camera.position.distanceTo(new T.Vector3(...views[j][1])) < 1e-5)
    }
})
test('Free camera is bounded, can ascend after landing and returns to a preset', () => {
  const { camera, control } = rig()
  control.button('KeyQ', true)
  control.update(1)
  assert.ok(control.free)
  assert.equal(camera.position.y, 0.16)
  control.button('KeyQ', false)
  control.button('KeyE', true)
  control.update(1)
  assert.ok(camera.position.y > 5)
  control.button('KeyE', false)
  control.button('KeyW', true)
  control.button('ShiftLeft', true)
  for (let i = 0; i < 30; i++) control.update(1)
  assert.equal(camera.position.z, -335)
  control.toggleFlight()
  assert.ok(!control.free)
  assert.ok(camera.position.distanceTo(new T.Vector3(...views[0][1])) < 1e-5)
})
test('Portrait framing expands vertically, tour and orbit stop on manual input', () => {
  const { camera, control } = rig()
  camera.aspect = 0.49
  control.resize()
  assert.ok(camera.fov > 60 && camera.fov <= 89)
  control.toggleOrbit()
  const origin = camera.position.clone()
  control.update(0.3)
  assert.ok(origin.distanceTo(camera.position) > 0.02)
  control.stop()
  assert.equal(control.update(0.3), false)
})
test('Every weather panorama and optical surface ships locally', async () => {
  const assets = await readdir('public/art')
  for (const name of Object.keys(presets)) {
    const data = await readFile('public/art/' + name + '.hdr')
    assert.match(data.subarray(0, 32).toString(), /^#\?RADIANCE/)
  }
  for (const key of ['asphalt', 'granules', 'grip', 'patches', 'cement', 'cementN', 'verge']) {
    assert.ok(assets.includes(key + '.jpg'))
  }
  const car = await readFile('public/art/car.glb')
  assert.equal(car.readUInt32LE(8), car.length)
  const info = JSON.parse(car.subarray(20, 20 + car.readUInt32LE(12)))
  assert.ok(info.images.every((i) => i.bufferView !== undefined))
  assert.ok(info.nodes.some((n) => n.name === 'BodyHeadlights'))
})
test('Manual camera movement interrupts auto orbit and resets cleanly', () => {
  const { camera, control } = rig()
  control.toggleOrbit()
  control.update(0.2)
  control.button('KeyA', true)
  control.update(0.2)
  control.clear()
  const atRest = camera.position.clone()
  control.update(0.2)
  assert.ok(control.free)
  assert.ok(camera.position.equals(atRest))
  control.next(-1)
  for (let i = 0; i < 60; i++) control.update(1 / 60)
  assert.ok(camera.position.distanceTo(new T.Vector3(...views.at(-1)[1])) < 1e-5)
})
