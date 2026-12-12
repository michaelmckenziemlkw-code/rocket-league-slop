import * as T from 'three'

export function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

// Group repeated hardware by material and section, so entire sections can be culled.
const block = new T.BoxGeometry()
const pipe = new T.CylinderGeometry(1, 1, 1, 8)
const face = new T.PlaneGeometry()
const up = new T.Vector3(0, 1, 0)
const unit = new T.Object3D()
export const surface = (color, roughness = 0.74, metalness = 0.1, props = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...props })

export class Section {
  constructor(scene) {
    this.scene = scene
    this.batches = new Map()
  }
  place(shape, material, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const id = shape.id + ':' + material.id
    if (!this.batches.has(id)) this.batches.set(id, { shape, material, instances: [] })
    unit.position.set(x, y, z)
    unit.scale.set(w, h, d)
    if (rx.isQuaternion) unit.quaternion.copy(rx)
    else unit.rotation.set(rx, ry, rz)
    unit.updateMatrix()
    this.batches.get(id).instances.push([unit.matrix.clone(), new T.Color(tint)])
  }
  box(mat, tint, x, y, z, w, h, d, rx, ry, rz) {
    this.place(block, mat, tint, x, y, z, w, h, d, rx, ry, rz)
  }
  rod(mat, tint, a, b, radius, square = false) {
    const delta = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a))
    const center = new T.Vector3(...a).addScaledVector(delta, 0.5)
    const length = delta.length()
    const rot = new T.Quaternion().setFromUnitVectors(up, delta.normalize())
    this.place(square ? block : pipe, mat, tint, ...center, radius, length, radius, rot)
  }
  sign(mat, x, y, z, w, h, ang = 0, tint = 0xffffff, tilt = 0) {
    this.place(face, mat, tint, x, y, z, w, h, 1, tilt, ang)
  }
  flush() {
    for (const { shape, material, instances } of this.batches.values()) {
      const mesh = new T.InstancedMesh(shape, material, instances.length)
      instances.forEach(([matrix, col], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, col)
      })
      mesh.castShadow = shape !== face && !material.transparent && !material.isMeshBasicMaterial
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      this.scene.add(mesh)
    }
    this.batches.clear()
  }
}
