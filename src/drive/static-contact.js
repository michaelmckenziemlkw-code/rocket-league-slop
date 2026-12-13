// At zero speed the rolling slip law cannot determine a holding force.
// Search for equilibrium inside each tyre's ellipse and brake torque
// interval. If it is infeasible, the ordinary rolling solve takes over.
const { abs, max, min, sqrt } = Math
export function staticSupport(s, wet) {
  // Only test feasibility at walking-stop transitions. Never substitute
  // a static reaction for the rolling force of a moving car.
  if (s.gas || abs(s.u) > 0.12 || abs(s.v) > 0.12 || abs(s.rate) > 0.1) return false
  let inclined = false,
    supported = false
  for (const w of s.wheels) {
    if (!w.load) continue
    supported = true
    if (abs(w.omega * w.radius) > 0.3) return false
    if (w.slopeX || w.slopeZ) inclined = true
  }
  if (!inclined) return supported
  const rest = !s.u && !s.v && !s.rate
  const contacts = []
  let cx = 0,
    cz = 0
  for (const w of s.wheels) {
    if (!w.load) continue
    const drive = w.driveTorque / w.radius
    const hold = w.brakeTorque / w.radius + (0.013 + 0.004 * wet) * w.load
    const low = max(-w.limitX, drive - hold)
    const high = min(w.limitX, drive + hold)
    if (low > high) return false
    // First try a purely vertical resultant through each hub.
    const vertical = w.load / w.normalY
    contacts.push({ w, low, high, fx: w.ty * vertical, fy: w.ly * vertical })
    cx += w.x
    cz += w.z
  }
  const n = contacts.length
  cx /= n
  cz /= n
  const arm = contacts.reduce((r, { w }) => r + (w.z - cz) ** 2 + (w.x - cx) ** 2, 0)

  // Alternate projections. Clip each reaction to the admissible set,
  // then distribute the residual force and moment about the centroid
  // of the contacts. This also handles a rear-only parking brake.
  for (let i = 0; i < 40; i++) {
    let left = 0,
      forward = 0,
      moment = 0
    for (const p of contacts) {
      const { w } = p
      p.fx = min(p.high, max(p.low, p.fx))
      const reserve = w.limitX > 0 ? w.limitY * sqrt(max(0, 1 - (p.fx / w.limitX) ** 2)) : 0
      p.fy = min(reserve, max(-reserve, p.fy))
      const vertical = w.load * w.normalY
      const x = w.tx * p.fx + w.lx * p.fy - w.slopeX * vertical
      const z = w.tz * p.fx + w.lz * p.fy - w.slopeZ * vertical
      left += x
      forward += z
      moment += x * (w.z - cz) - z * (w.x - cx)
    }
    if (abs(left) + abs(forward) < 1e-4 && abs(moment) < 1e-4) {
      if (rest)
        for (const { w, fx, fy } of contacts) {
          w.fx = fx
          w.fy = fy
          w.usage = w.limitX > 0 ? Math.hypot(fx / w.limitX, fy / w.limitY) : 0
          w.aligningMoment = 0
          w.deflection = (fy * w.relaxationLength) / max(w.corneringStiffness, 1)
        }
      return true
    }
    if (!arm) return false
    const couple = moment / arm
    for (const p of contacts) {
      const { w } = p
      const dx = -left / n - couple * (w.z - cz)
      const dz = -forward / n + couple * (w.x - cx)
      const dy = w.slopeX * dx + w.slopeZ * dz
      p.fx += w.tx * dx + w.ty * dy + w.tz * dz
      p.fy += w.lx * dx + w.ly * dy + w.lz * dz
    }
  }
  return false
}
