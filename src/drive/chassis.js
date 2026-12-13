import * as T from 'three'
import { runningIntensity } from '../tailLights.js'
import { offset } from './trial.js'

// The GLB is batched by finish. Share packed attributes, subdivide only the
// triangle indices and keep each mesh's quantisation transform intact.
export function chassis(body, axles, root, uniforms) {
  const holder = new T.Group()
  holder.add(body)
  const hubs = [0, 1, 2, 3].map((i) => {
    const hub = new T.Group(),
      rim = new T.Group(),
      a = i < 2 ? 0 : 2
    hub.position.set((i % 2 ? -1 : 1) * axles[a], 0.356, axles[a + 1])
    hub.add(rim)
    holder.add(hub)
    return { hub, rim }
  })
  body.updateMatrixWorld(true)
  const meshes = []
  body.traverse((o) => {
    if (o.isMesh) meshes.push(o)
  })
  const point = new T.Vector3(),
    lamps = new Set()
  for (const o of meshes) {
    const role = o.material.name
    if (role === 'RedLamp') lamps.add(o.material)
    if (!['Metal', 'Rubber', 'Rotor', 'Graphite', 'Chrome', 'Yellow'].includes(role)) continue
    const g = o.geometry,
      idx = g.index.array
    const bins = Array.from({ length: 5 }, () => [])
    for (let j = 0; j < idx.length; j += 3) {
      const { x, y, z } = point
        .fromBufferAttribute(g.attributes.position, idx[j])
        .applyMatrix4(o.matrixWorld)
      let group = (z < 0 ? 2 : 0) + (x < 0 ? 1 : 0)
      const r = Math.hypot(y - 0.356, z - hubs[group].hub.position.z)
      if (role === 'Chrome' && (Math.abs(x) < 0.81 || r > 0.11)) group = 4
      if ((role === 'Graphite' || role === 'Yellow') && (Math.abs(x) < 0.74 || r > 0.31)) group = 4
      bins[group].push(idx[j], idx[j + 1], idx[j + 2])
    }
    hubs.forEach(({ hub, rim }, i) => {
      if (!bins[i].length) return
      const geo = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(g.attributes)) geo.setAttribute(name, attr)
      geo.setIndex(bins[i])
      const piece = new T.Mesh(geo, o.material)
      piece.matrixAutoUpdate = false
      piece.matrix
        .makeTranslation(-hub.position.x, -hub.position.y, -hub.position.z)
        .multiply(o.matrixWorld)
      if (role === 'Rubber') hubs[i].rubber = { piece, rest: piece.matrix.clone() }
      piece.castShadow = piece.receiveShadow = true
      const caliper = role === 'Yellow' || role === 'Graphite'
      ;(caliper ? hub : rim).add(piece)
    })
    if (bins[4].length) g.setIndex(bins[4])
    else o.removeFromParent()
  }
  const pivot = new T.Vector3(0, 0.475, -offset)
  const rest = body.position.clone()
  const rotation = new T.Matrix4(),
    scale = new T.Matrix4()
  function pose(car, x = 0, z = 0, yaw = 0) {
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    root.updateMatrix()
    uniforms.uVehicleFrame.value.copy(root.matrix).invert()
    uniforms.uVehicleFrame.value.elements[13] -= car?.heave ?? 0
    body.rotation.set(-Math.atan(car?.pitch ?? 0), 0, Math.atan(car?.roll ?? 0))
    body.position.copy(rest).sub(pivot).applyQuaternion(body.quaternion).add(pivot)
    body.position.y += car?.heave ?? 0
    hubs.forEach(({ hub, rim, rubber }, i) => {
      const w = car?.wheels[i]
      hub.position.y = 0.356 + (w?.hub ?? 0)
      hub.rotation.set(0, (w?.steer ?? 0) + (w?.toe ?? 0), -(w?.inclination ?? 0), 'YXZ')
      rim.rotation.x = w?.spin ?? 0
      // Approximate radial compliance in the vertical direction, even as
      // the wheel spins. Neither rim nor caliper inherits this scale.
      if (rubber) {
        const lift = w ? Math.min(w.hub - w.road, w.unloadedRise) : 0
        const spin = rim.rotation.x
        rubber.piece.matrix
          .makeRotationX(-spin)
          .multiply(scale.makeScale(1, 1 + lift / 0.356, 1))
          .multiply(rotation.makeRotationX(spin))
          .multiply(rubber.rest)
      }
    })
    for (const lamp of lamps) lamp.emissiveIntensity = car?.brake > 0.02 ? 5.2 : runningIntensity
  }
  return { holder, pose }
}
