import * as T from 'three'
import { paint, Section, surface } from '../objects.js'
import { obstacles, profileHeight } from './profiles.js'

// Adapt the mesh density to the tapered shoulders of each ramp.
export function stripGeometry() {
  const points = [],
    uv = [],
    indices = []
  for (const b of obstacles) {
    const nx = 2 * Math.ceil(b.width / 0.16),
      nz = 32
    const base = points.length / 3
    for (let i = 0; i <= nz; i++) {
      for (let j = 0; j <= nx; j++) {
        const x = b.x + (j / nx - 0.5) * b.width,
          z = b.z + (i / nz - 0.5) * b.length
        points.push(x, profileHeight(b, x, z) + 0.002, z)
        uv.push((j / nx) * Math.round(b.width), i / nz)
        if (i === nz || j === nx) continue
        const a = base + i * (nx + 1) + j
        indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function buildBumps(site) {
  const group = new T.Group()
  site.add(group)
  group.visible = false
  const rubber = surface(0xffffff, 0.82, 0, {
    map: paint(256, 512, (g, w, h) => {
      g.fillStyle = '#24282b'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ffc138'
      for (const y of [62, 302]) {
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(w / 2, y - 42)
        g.lineTo(w, y)
        g.lineTo(w, y + 85)
        g.lineTo(w / 2, y + 43)
        g.lineTo(0, y + 85)
        g.fill()
      }
      for (let i = 0; i < h; i += 9) {
        g.fillStyle = '#0003'
        g.fillRect(0, i, w, 2)
        g.fillStyle = '#fff2'
        g.fillRect(0, i + 2, w, 1)
      }
      g.fillStyle = '#11191c'
      g.fillRect(0, 0, 4, h)
      g.fillRect(0, h / 2 - 2, w, 4)
      for (const x of [18, 238])
        for (const y of [27, 229, 283, 485]) {
          g.beginPath()
          g.arc(x, y, 5, 0, 2 * Math.PI)
          g.fill()
        }
    }),
  })
  const ramps = new T.Mesh(stripGeometry(), rubber)
  ramps.receiveShadow = true
  group.add(ramps)
  const s = new Section(group)
  const ink = surface(0xffffff, 0.78, 0, {
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  // Paint only: the entire pad remains traversable.
  for (const side of [-1, 1]) {
    const x = side * 2.85
    s.sign(ink, x, 0.003, -3, 0.095, 132, 0, 0xf3f3ed, -Math.PI / 2)
    for (let z = -68; z < 63; z += 3)
      s.sign(
        ink,
        x + side * 0.19,
        0.003,
        z,
        0.16,
        1.35,
        0,
        z > 43 ? 0xff5422 : 0xffb514,
        -Math.PI / 2,
      )
  }
  for (const b of obstacles) {
    if (!b.mark) continue
    const sign = surface(0xffffff, 0.78, 0, {
      map: paint(256, 256, (g, w, h) => {
        g.fillStyle = '#141d27'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#ffae1c'
        g.fillRect(0, 0, w, 14)
        g.font = 'italic 900 106px Arial'
        g.fillStyle = '#fff'
        g.textAlign = 'center'
        g.fillText(b.mark, 128, 135, 222)
        g.font = 'bold 44px Arial'
        g.fillStyle = '#ffbe30'
        g.fillText(Math.round(b.height * 1000) + ' MM', 128, 213)
      }),
    })
    for (const side of [-1, 1])
      s.sign(sign, side * 4.45, 0.004, b.z - 2.25, 2.4, 4, Math.PI, 0xffffff, Math.PI / 2)
  }
  s.flush()
  return group
}
