import { SPA_START, SPA_END, SPA_FINISH, spaProject } from './spa.js'
import { STEP } from './spec.js'

// The centre of mass is offset from the geometric centre of the Porsche.
// A concave wall at the hairpin can touch the middle of a door before
// either bumper. Sample both flanks on the same station model as the mesh.
export function sectorStep(t, offset) {
  const car = t.car
  const p = spaProject(car.x, car.z)
  const previous = t.station
  t.station = p.s
  t.grade = p.grade
  t.lateral = p.lateral
  const c = Math.cos(car.yaw)
  const d = Math.sin(car.yaw)
  let outside = 0
  for (const side of [-1, 1]) {
    const x = 0.95 * side
    const segments = p.s > 218 && p.s < 285 ? 12 : 2
    for (let i = 0; i <= segments; i++) {
      const end = (2 * i) / segments - 1
      const z = offset + end * 2.26
      const q = spaProject(car.x + c * x + d * z, car.z - d * x + c * z)
      if (
        q.lateral > q.left ||
        q.lateral < -q.right ||
        q.s + q.along <= SPA_START ||
        q.s + q.along >= SPA_END
      ) {
        t.impact = true
        return
      }
    }
  }
  if (!t.started || t.result !== null) return
  // A run can continue through the runoff, but only clean times are saved.
  for (const w of car.wheels) {
    const q = spaProject(car.x + c * w.x + d * w.z, car.z - d * w.x + c * w.z)
    if (Math.abs(q.lateral) > q.halfWidth + (w.front ? 0.1225 : 0.1625)) outside++
  }
  if (outside === 4) t.invalid = true
  if (previous < SPA_FINISH && p.s >= SPA_FINISH) {
    t.time -= (STEP * (p.s - SPA_FINISH)) / (p.s - previous)
    t.result = t.time
  }
}

// Clip the chase boom to the drivable corridor. Camera clearance follows
// the bank and grade behind the car, including at the bottom of Eau Rouge.
export function sectorCamera(camera, s, x, z, yaw, distance) {
  const c = Math.cos(yaw),
    d = Math.sin(yaw)
  let arm = distance,
    q
  do {
    const cx = x - arm * d,
      cz = z - arm * c
    q = spaProject(cx, cz)
    if (
      arm <= 0 ||
      (q.lateral < q.left - 0.45 &&
        q.lateral > -q.right + 0.45 &&
        q.s + q.along > SPA_START + 0.5 &&
        q.s + q.along < SPA_END - 0.5)
    )
      break
    arm = Math.max(0, arm - 0.35)
  } while (true)
  const eye = distance ? q.y + 2.21 : s.heave + 1.52
  camera.position.set(x - d * arm, eye, z - c * arm)
  const look = distance ? 7 : 12
  const next = spaProject(x + look * d, z + look * c)
  const tilt = Math.cos(yaw - s.yaw) * s.pitch + Math.sin(yaw - s.yaw) * s.roll
  const target = distance ? next.y + 0.24 : s.heave + 1.02 + look * tilt
  camera.lookAt(x + look * d, target, z + look * c)
}
