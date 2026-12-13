// Height, tangents and forces in the car's yaw frame, ordered X left,
// Y up, Z forward. The wheel positions remain in the horizontal plane.
export function sampleRoad(s, w, road, c, d) {
  if (!road) {
    w.road = w.slopeX = w.slopeZ = w.roadSpeed = 0
    w.normalY = w.surfaceGrip = 1
    return
  }
  const x = s.x + c * w.x + d * w.z,
    z = s.z - d * w.x + c * w.z
  // Quadrature across an approximate contact footprint. A narrow kerb
  // engages part of the patch before the centre passes over it.
  const width = w.front ? 0.075 : 0.093
  const length = 0.055
  const left = road(x + width * c, z - width * d)
  const right = road(x - width * c, z + width * d)
  const ahead = road(x + length * d, z + length * c)
  const behind = road(x - length * d, z - length * c)
  w.road = (2 * road(x, z) + left + right + ahead + behind) / 6
  w.slopeX = (left - right) / (2 * width)
  w.slopeZ = (ahead - behind) / (2 * length)
  w.roadSpeed = w.slopeX * (s.v + s.rate * w.z) + w.slopeZ * (s.u - s.rate * w.x)
  w.normalY = 1 / Math.sqrt(1 + w.slopeX ** 2 + w.slopeZ ** 2)
  w.surfaceGrip = road.grip?.(x, z) ?? 1
}

// Forward is tangent to the road along the wheel heading. The left
// vector is n cross forward. Resolve velocity and force in the same
// orthonormal basis so the work done by contact is frame independent.
export function patchVelocity(s, w, c, d) {
  const uphill = d * w.slopeX + c * w.slopeZ
  const scale = 1 / Math.sqrt(1 + uphill * uphill)
  w.tx = d * scale
  w.ty = uphill * scale
  w.tz = c * scale
  w.lx = (w.tz + w.slopeZ * w.ty) * w.normalY
  w.ly = (w.slopeX * w.tz - w.slopeZ * w.tx) * w.normalY
  w.lz = -(w.tx + w.slopeX * w.ty) * w.normalY
  const z = s.u - s.rate * w.x,
    x = s.v + s.rate * w.z
  w.forward = w.tx * x + w.ty * w.hubSpeed + w.tz * z
  w.across = w.lx * x + w.ly * w.hubSpeed + w.lz * z
}

export function projectContact(w, dt) {
  // The normal's vertical impulse was applied in suspension(). Transfer
  // the tangential contribution to the unsprung mass in this same step.
  const normal = w.normalY * w.load
  const up = w.fx * w.ty + w.fy * w.ly
  w.forceX = w.fx * w.tx + w.fy * w.lx - w.slopeX * normal
  w.forceY = normal + up
  w.forceZ = w.fx * w.tz + w.fy * w.lz - w.slopeZ * normal
  const delta = (dt * up) / w.unsprung
  w.hubSpeed += delta
  w.hub += dt * delta
}
