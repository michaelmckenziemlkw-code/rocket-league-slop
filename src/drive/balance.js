// Display only. Distinguish running out of cornering grip at one axle
// from straight-line wheelspin, braking or simply reversing.
export function balance(s) {
  const speed = Math.hypot(s.u, s.v)
  const beta = (Math.atan2(s.v, Math.abs(s.u)) * 180) / Math.PI
  const axle = (a, b) => {
    const total = Math.max(1, a.load + b.load)
    return (
      ((a.load * Math.abs(a.angle)) / a.peakAngle + (b.load * Math.abs(b.angle)) / b.peakAngle) /
      total
    )
  }
  const front = axle(s.wheels[0], s.wheels[1]),
    rear = axle(s.wheels[2], s.wheels[3])
  let state = ''
  if (speed > 4 && s.u > 0) {
    if (rear > 0.82 && Math.abs(beta) > 5 && rear > front * 0.92) state = 'Занос'
    else if (front > 0.9 && front > rear * 1.12) state = 'Снос'
    else if (front > 0.9 && rear > 0.9) state = 'Скольжение'
  }
  return { beta: speed > 1 ? beta : 0, state }
}
