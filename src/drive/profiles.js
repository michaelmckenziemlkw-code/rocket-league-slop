// The mesh and the four contact patches share this height field in metres.
// Smooth edges permit crossing in either direction, including diagonally.
export const obstacles = [
  { x: 0, z: -42, width: 5, length: 3.6, height: 0.065, label: 'Обе стороны', mark: '01' },
  { x: 0.85, z: -12, width: 1.55, length: 2.1, height: 0.05, label: 'Слева', mark: '02 L' },
  { x: -0.85, z: 5, width: 1.55, length: 2.1, height: 0.05, label: 'Справа', mark: '02 R' },
  ...Array.from({ length: 9 }, (_, i) => ({
    x: 0,
    z: 30 + i * 1.6,
    width: 5,
    length: 1.25,
    height: 0.018,
    label: 'Гребёнка',
    mark: i === 0 ? '03' : null,
  })),
]
export function profileHeight(b, x, z) {
  const t = (Math.abs(z - b.z) * 2) / b.length
  const edge = b.width / 2 - Math.abs(x - b.x)
  if (t >= 1 || edge <= 0) return 0
  const f = Math.min(1, edge / 0.38)
  return b.height * (0.5 + 0.5 * Math.cos(t * Math.PI)) * f * f * (3 - 2 * f)
}
export function roadHeight(x, z) {
  if (Math.abs(x) > 2.5 || z < -44 || z > 44) return 0
  for (const b of obstacles) {
    if (Math.abs(z - b.z) < b.length / 2) return profileHeight(b, x, z)
  }
  return 0
}
