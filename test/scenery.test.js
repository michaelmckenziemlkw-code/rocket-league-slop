import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { SPA_START, SPA_JOIN, SPA_END, spaPoint, spaProject } from '../src/drive/spa.js'
import { fence } from '../src/fence.js'
import { valley } from '../src/drive/scenery-terrain.js'
import { plantForest } from '../src/drive/scenery-woods.js'
import { buildWalls, edge } from '../src/drive/scenery-fence.js'

const land = valley()

test('Spa terrain stays below the racing surface and both runoff areas', () => {
  let clearance = Infinity
  for (let s = SPA_START; s <= SPA_END; s += 0.5) {
    const p = spaPoint(s)
    const left = s <= SPA_JOIN ? 16 : p.left
    const right = s <= SPA_JOIN ? 28 : p.right
    for (let i = 0; i <= 40; i++) {
      const q = spaPoint(s, ((left + right) * i) / 40 - right)
      const g = land.sample(q.x, q.z)
      clearance = Math.min(clearance, q.y - g.y)
      assert.equal(g.cover, 0)
    }
  }
  assert.ok(clearance > 0.3)
})

test('Spa walls meet the straight and keep the traversable edge in view', () => {
  assert.equal(SPA_START - 6, (fence.first - 0.5) * fence.section)
  for (const side of [-1, 1]) {
    const join = edge(SPA_JOIN, side)
    assert.equal(join.z, (fence.last + 0.5) * fence.section)
    assert.equal(join.x, side > 0 ? 9 : -8.69)
  }
  const site = new T.Group()
  const net = new T.MeshBasicMaterial({ transparent: true })
  const dummy = new T.Texture()
  buildWalls(site, { cement: dummy, cementN: dummy }, net, new T.MeshStandardMaterial())
  let span = 0
  for (const mesh of site.children) {
    const position = mesh.geometry.attributes.position
    if (mesh.isInstancedMesh || mesh.material === net) continue
    for (let i = 0; i < position.count; i++) {
      const p = spaProject(position.getX(i), position.getZ(i))
      const clearance = Math.abs(p.lateral) - (p.lateral > 0 ? p.left : p.right)
      assert.ok(clearance > -0.001 && clearance < 0.8)
      if (Math.abs(clearance) < 0.001) {
        span++
        if (i % 2 !== 0) continue
        const mid = spaProject(
          (position.getX(i) + position.getX(i + 1)) / 2,
          (position.getZ(i) + position.getZ(i + 1)) / 2,
        )
        assert.ok(
          Math.abs(Math.abs(mid.lateral) - (mid.lateral > 0 ? mid.left : mid.right)) < 0.005,
        )
      }
    }
  }
  assert.ok(span > 2 * (SPA_END - SPA_JOIN))
})

test('Spa woods restore full coverage and retain culling bounds through LOD changes', () => {
  const site = new T.Group()
  const forest = plantForest(site, land, new T.MeshLambertMaterial())
  const count = () => site.children.reduce((sum, mesh) => sum + mesh.count, 0)
  const total = count()
  assert.ok(total > 20000)
  forest.density(0)
  assert.equal(count(), 0)
  forest.follow(spaPoint(1300))
  forest.density(1)
  assert.equal(count(), total)
  assert.ok(site.children.some((mesh) => mesh.castShadow))
  assert.ok(site.children.every((mesh) => Number.isFinite(mesh.boundingSphere.radius)))
})
