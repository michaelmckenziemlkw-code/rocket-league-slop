import * as T from 'three'
import { gates, halfGate, end, rear, finish } from './trial.js'

export function course(scene) {
  const group = new T.Group()
  scene.add(group)
  group.visible = false
  const orange = new T.MeshStandardMaterial({ color: 0xff4c04, roughness: 0.5 })
  const white = new T.MeshStandardMaterial({ color: 0xfdfbf1, roughness: 0.37 })
  const black = new T.MeshStandardMaterial({ color: 0x151821, roughness: 0.85 })
  const cones = new T.Group()
  group.add(cones)
  function repeat(parent, positions, geometry, mat, y) {
    const mesh = new T.InstancedMesh(geometry, mat, positions.length)
    mesh.receiveShadow = mesh.castShadow = true
    positions.forEach(([x, z], i) => mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)))
    parent.add(mesh)
  }
  const pts = gates.flatMap(({ x, z }) => [
    [x - halfGate - 0.19, z],
    [x + halfGate + 0.19, z],
  ])
  repeat(cones, pts, new T.BoxGeometry(0.4, 0.055, 0.4), black, 0.028)
  for (let i = 0; i < 5; i++) {
    const r = 0.173 - 0.028 * i
    repeat(
      cones,
      pts,
      new T.CylinderGeometry(r - 0.028, r, 0.145, 18),
      i % 2 ? white : orange,
      0.127 + 0.145 * i,
    )
  }
  // Tall sleeves remain visible behind the car and between distant gates.
  const sleeves = new T.MeshStandardMaterial({
    color: 0xff4900,
    emissive: 0x9a1800,
    roughness: 0.65,
  })
  repeat(cones, pts, new T.CylinderGeometry(0.034, 0.042, 1.66, 10), black, 1.55)
  repeat(cones, pts, new T.BoxGeometry(0.265, 1.03, 0.095), sleeves, 1.8)
  repeat(cones, pts, new T.BoxGeometry(0.265, 0.175, 0.1), white, 2.1)
  repeat(
    cones,
    gates.map((g) => [g.x, g.z]),
    new T.BoxGeometry(halfGate * 2, 0.006, 0.22),
    white,
    0.005,
  )
  const line = Array.from({ length: 34 }, (_, i) => [-8.25 + i * 0.5, finish])
  repeat(cones, line, new T.BoxGeometry(0.5, 0.008, 1), white, 0.005)
  for (let i = 0; i < 2; i++)
    repeat(
      cones,
      line.filter((_, k) => k % 2 === i).map(([x, z]) => [x, z + 0.25 - i * 0.5]),
      new T.BoxGeometry(0.5, 0.008, 0.5),
      black,
      0.01,
    )
  for (let i = 0; i < 2; i++) {
    const blocks = [end + 0.27, rear - 0.27].flatMap((z) =>
      Array.from({ length: 5 }, (_, k) => [-8.1 + i * 1.8 + k * 3.6, z]),
    )
    repeat(group, blocks, new T.BoxGeometry(1.79, 0.9, 0.54), i ? orange : white, 0.45)
  }
  return (mode) => {
    group.visible = !!mode
    cones.visible = mode === 'slalom'
  }
}
