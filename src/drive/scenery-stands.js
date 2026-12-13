import * as T from 'three'
import { paint, rng, Section, surface } from '../objects.js'
import { edge } from './scenery-fence.js'
import { spaPoint } from './spa.js'

const { sin, cos, PI, max } = Math
const iron = 0x444c53,
  silver = 0xa6acae,
  white = 0xe7e6de,
  slate = 0x1b2531

function group(site, p, yaw) {
  const local = new T.Group()
  local.position.set(p.x, p.y, p.z)
  local.rotation.y = yaw
  site.add(local)
  return new Section(local)
}

// Straight terraces stand behind a curved wall. Find an enclosing tangent
// rather than allowing a chord between two endpoints to cut across runoff.
function grandstand(site, kit, start, end, rows, roof, gap, seats) {
  const a = edge(start, 1),
    b = edge(end, 1)
  const yaw = Math.atan2(b.x - a.x, b.z - a.z)
  let shift = 0
  for (let t = start; t <= end; t++) {
    const p = edge(t, 1)
    shift = max(shift, cos(yaw) * (p.x - a.x) - sin(yaw) * (p.z - a.z))
  }
  const front = {
    x: (a.x + b.x) * 0.5 + cos(yaw) * (gap + shift),
    y: max(a.y, b.y),
    z: (a.z + b.z) * 0.5 - sin(yaw) * (gap + shift),
  }
  const s = group(site, front, yaw)
  const { metal, matte, glass, signs } = kit
  const bays = Math.floor(Math.hypot(a.x - b.x, a.z - b.z) / 8)
  const length = bays * 8
  const rand = rng(start)
  const deck = rows > 20 ? 4.1 : 2
  const width = 0.81 * rows
  const top = deck + 0.468 * rows
  // Continuous foundations, glazed boxes below the upper tribune and
  // a narrow walkway directly in front of the seating.
  s.box(kit.concrete, 0xb9b7b0, width * 0.5, -8.6, 0, width + 0.9, 17.4, length)
  s.box(metal, iron, -0.5, 0.21, 0, 0.19, 0.45, length + 0.38)
  if (rows > 20) {
    // Strings of low advertising boards against the retaining wall.
    for (let i = 0; i < 4; i++) {
      const z = 16 * i - length / 2 + 8
      s.box(metal, iron, -0.52, -2.16, z, 0.13, 2.52, 15.92)
      s.sign(i % 2 ? signs.wall : signs.brand, -0.6, -2.16, z, 15.83, 2.37, -PI / 2)
    }
  }
  s.box(metal, white, width * 0.5, deck - 0.18, 0, width + 2.6, 0.43, length + 0.4)
  s.box(metal, iron, -1.23, deck + 1.1, 0, 0.059, 0.059, length)
  for (let i = 0; i < rows; i++) {
    const x = 0.81 * i
    const y = deck + 0.468 * i
    s.box(matte, 0x8c8983, x, y, 0, 0.815, 0.475, length)
    s.box(matte, 0x484848, x - 0.37, y + 0.239, 0, 0.046, 0.031, length)
    for (let j = 0; j < bays; j++) {
      const center = 8 * (j + 0.5) - length / 2
      for (let n = 0; n < 14; n++) {
        const z = center + (n - 6.5) * 0.56
        if (j % 2 === 0 && n < 3) {
          if (!n) s.box(matte, white, x - 0.21, y + 0.32, z + 0.56, 0.39, 0.18, 1.67)
          continue
        }
        const tint = seats[Math.floor(rand() * seats.length)]
        s.box(matte, tint, x - 0.073, y + 0.44, z, 0.39, 0.1, 0.502)
        s.box(matte, tint, x + 0.13, y + 0.64, z, 0.084, 0.45, 0.502, 0, 0, -0.16)
      }
    }
  }
  if (roof) {
    s.box(
      metal,
      0xbcc0c3,
      width / 2 - 0.46,
      top + 5.1,
      0,
      width + 3.2,
      0.19,
      length + 2,
      0,
      0,
      -0.046,
    )
    s.box(matte, white, -2.05, top + 5.55, 0, 0.23, 0.56, length + 2)
    s.box(metal, iron, width + 0.74, top + 3.44, 0, 0.14, 0.17, length)
    for (let i = 1; i <= 8; i++) {
      s.box(
        metal,
        silver,
        (width * i) / 8,
        top + 5.38 - ((width * i) / 8) * 0.046,
        0,
        0.14,
        0.24,
        length + 1.9,
      )
    }
  }
  for (let j = 0; j <= bays; j++) {
    const z = 8 * j - length / 2
    s.box(matte, 0x686661, -0.49, -8.6, z, 0.13, 17.4, 0.095)
    if (rows > 20) {
      // Exposed foundations under the high side of the grandstand.
      s.box(matte, 0xa29983, 0.11, -8.5, z, 1.08, 17, 0.28)
    }
    if (j < bays) {
      s.box(glass, 0xaabfd0, width / 2, deck / 2, z + 4, width, deck, 7.99)
      if (rows > 20) s.sign(signs.windows, -0.01, deck / 2, z + 4, 7.92, deck - 0.49, -PI / 2)
      else s.sign(j % 2 ? signs.brand : signs.wall, -0.01, deck / 2, z + 4, 7.76, 1.01, -PI / 2)
      for (let i = 0; i < 5; i++) {
        s.box(metal, silver, -1.23, deck + 0.53, z + 1.6 * i, 0.049, 1.14, 0.049)
        s.box(metal, silver, -0.046, deck / 2, z + 1.6 * i, 0.14, deck, 0.104)
      }
    }
    const back = width - 0.42
    s.box(matte, 0x797875, back, top / 2, z, 0.48, top, 0.46)
    for (let i = 0; i < rows; i += 5) {
      const x = 0.81 * i
      const y = deck + 0.468 * i
      s.box(matte, 0x797875, x, (y + deck) / 2, z, 0.41, y - deck + 0.24, 0.42)
    }
    s.rod(metal, white, [-0.4, deck - 0.1, z], [back, top - 0.54, z], 0.51, true)
    if (!roof) continue
    for (const x of [back, 1.5]) {
      s.box(metal, white, x, (top + deck + 5) / 2, z, 0.23, top - deck + 5, 0.21)
    }
    const beam = (x) => top + 5.47 - x * 0.046
    s.rod(metal, white, [-2, beam(-2), z], [width + 1, beam(width + 1), z], 0.43, true)
    for (let i = 0; i < 10; i++) {
      const step = (width + 3) / 10
      const x = -2 + i * step
      const p = [x + step * 0.5, beam(x) - 1.44, z]
      s.rod(metal, iron, [x, beam(x), z], p, 0.075, true)
      s.rod(metal, iron, p, [x + step, beam(x + step), z], 0.075, true)
    }
  }
  s.flush()
}

function paddock(site, kit) {
  const { metal, matte, signs } = kit
  for (let k = 0; k < 4; k++) {
    const s = new Section(site)
    for (let j = 0; j < 8; j++) {
      const t = 532 + k * 80 + j * 10
      const p = edge(t, -1, 8.4)
      const yaw = p.yaw
      const box = (mat, tint, x, y, z, w, h, d) =>
        s.box(
          mat,
          tint,
          p.x + x * cos(yaw) + z * sin(yaw),
          p.y + y,
          p.z - x * sin(yaw) + z * cos(yaw),
          w,
          h,
          d,
          0,
          yaw,
        )
      box(matte, 0x67696b, -3, -1, 0, 20, 2.1, 10.43)
      box(matte, 0xd4d0c8, -6, 2.35, 0, 11.8, 4.7, 10.04)
      for (let b of [-1, 1]) {
        box(metal, slate, 0, 1.95, b * 2.52, 0.24, 3.98, 4.58)
        for (let i = 1; i < 13; i++)
          box(metal, 0x697077, 0.124, i * 0.293, b * 2.52, 0.024, 0.271, 4.52)
        box(metal, iron, 0.15, 1.95, b * 0.25, 0.34, 4.19, 0.27)
      }
      box(metal, slate, -5, 4.45, 0, 12.7, 0.7, 10.08)
      box(metal, white, -5, 4.87, 0, 12.74, 0.17, 10.08)
      box(metal, slate, -5, 6.17, 0, 9.74, 2.65, 10)
      s.sign(signs.windows, p.x, p.y + 6.17, p.z, 9.96, 2.47, yaw + PI / 2)
      for (let n = -4; n <= 4; n++) box(metal, silver, 0.05, 6.21, n, 0.12, 2.64, 0.068)
      box(metal, 0xbdb9b3, -5, 7.61, 0, 11.7, 0.24, 10.13)
      if (j % 2 === 0) box(metal, 0x8c8a83, -4, 8.02, 0, 1.31, 0.55, 3.15)
    }
    s.flush()
  }
}

function tower(site, kit) {
  const { metal, matte, glass } = kit
  const p = edge(727, -1, 29)
  const view = spaPoint(635)
  const yaw = Math.atan2(view.x - p.x, view.z - p.z)
  const s = group(site, p, yaw)
  const disc = new T.CylinderGeometry(1, 1, 1, 48)
  s.place(disc, matte, 0xc0c1ba, 0, 8.6, 0, 7.4, 25, 7.4)
  s.box(matte, white, 0, 18, 3.5, 13, 16, 5.2)
  for (const y of [5, 9, 13, 17]) {
    const radius = y < 16 ? 12 : 9
    s.place(disc, metal, white, 0, y, 0, radius, 0.65, radius)
    s.place(disc, glass, 0x788898, 0, y + 1.98, 0, 7.7, 3.13, 7.7)
    for (let i = 0; i < 48; i++) {
      const t = (i * PI) / 24
      s.box(metal, silver, radius * sin(t), y + 0.69, radius * cos(t), 0.047, 1.33, 0.047)
      for (const h of [0.88, 1.32])
        s.box(
          metal,
          silver,
          radius * sin(t + PI / 48),
          y + h,
          radius * cos(t + PI / 48),
          radius * 0.134,
          0.064,
          0.055,
          0,
          t + PI / 48,
        )
    }
  }
  s.box(metal, white, 0, 22.95, 6.13, 15.2, 5.9, 1.1)
  s.sign(kit.signs.brand, 0, 18.42, 7.85, 10.5, 1.4)
  for (const x of [-4.3, 4.3])
    for (let i = 0; i < 32; i++)
      s.box(metal, 0xb5b7b8, x + i * 0.09 - 1.42, 23.12, 6.7, 0.032, 5.5, 0.069)
  // Clock is a static architectural detail, independent of the lap timer.
  const clock = surface(0xffffff, 0.64, 0, {
    map: paint(512, 512, (g, w, h) => {
      g.fillStyle = '#f9f8ed'
      g.fillRect(0, 0, w, h)
      g.translate(w / 2, h / 2)
      g.fillStyle = '#1b2227'
      for (let i = 0; i < 12; i++) {
        g.fillRect(-6, -230, 12, 39)
        g.rotate(PI / 6)
      }
      g.rotate(-0.88)
      g.fillRect(-9, -138, 18, 156)
      g.rotate(1.9)
      g.fillRect(-5, -181, 10, 193)
    }),
  })
  s.sign(clock, 0, 23, 6.71, 5.1, 5.1)
  s.box(metal, iron, 0, 28, 0, 0.09, 6, 0.09)
  s.flush()
}

export function buildStands(site, kit) {
  const blue = [0x1f456c, 0x305b83, 0x3e668b, 0x7690ae]
  const white = [0xbfc4c1, 0xc6c7c7, 0xd4d3cc, 0xe6e1d8]
  grandstand(site, kit, 287, 374, 12, true, 5, blue)
  grandstand(site, kit, 467, 559, 14, false, 3, white)
  grandstand(site, kit, 571, 665, 18, true, 5, blue)
  grandstand(site, kit, 762, 848, 12, false, 5, blue)
  grandstand(site, kit, 1046, 1174, 25, true, 4, white)
  paddock(site, kit)
  tower(site, kit)
}
