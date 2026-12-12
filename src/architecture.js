import * as T from 'three'
import { Section, rng, surface } from './objects.js'
import { fence } from './fence.js'
import { signs } from './lettering.js'

const halfPi = Math.PI / 2
const iron = 0x464e56,
  steel = 0xa7adb0,
  black = 0x15191d,
  aluminium = 0xc9cfd1,
  red = 0xc92512
const metal = surface(0xffffff, 0.42, 0.53)
const matte = surface(0xffffff, 0.81, 0.04)
const bulb = new T.MeshBasicMaterial({ color: new T.Color(4, 4.6, 5) })
const live = new T.MeshBasicMaterial({ color: new T.Color(7, 0.06, 0.008) })
const rand = rng(490)

function bridge(s, art, z) {
  for (const x of [-9.55, 10]) {
    s.box(metal, iron, x, 3.55, z, 0.52, 7.1, 1.52)
    for (const a of [-1, 1]) {
      s.box(metal, steel, x, 3.56, z + a * 0.74, 0.63, 7.12, 0.12)
      s.box(metal, black, x, 3.56, z + a * 0.808, 0.25, 7.12, 0.03)
    }
    s.box(matte, black, x, 1.1, z, 0.91, 2.2, 2.1)
  }
  s.box(metal, black, 0.2, 6.6, z, 20.36, 2.15, 1.54)
  for (const d of [-1, 1]) {
    s.sign(art.bridge, 0.2, 6.6, z + d * 0.78, 20.33, 2.11, d === 1 ? 0 : Math.PI)
    for (const y of [5.48, 7.71, 8.48]) s.box(metal, steel, 0.2, y, z + d * 0.78, 20.4, 0.065, 0.09)
    for (let i = -9; i <= 10; i++) s.box(metal, iron, i, 8.08, z + d * 0.78, 0.043, 0.81, 0.041)
  }
  for (let i = -10; i < 10; i++) s.box(metal, iron, i + 0.55, 5.47, z, 0.12, 0.1, 1.55)
  s.box(metal, black, 0, 5.28, z + 0.4, 3.24, 0.19, 0.54)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.49
    s.box(matte, black, x, 4.82, z + 0.4, 0.445, 1.1, 0.43)
    for (let j = 0; j < 4; j++) {
      const y = 4.45 + j * 0.245
      s.rod(metal, 0x262626, [x, y, z + 0.59], [x, y, z + 0.68], 0.11)
      s.rod(
        j === 1 ? live : matte,
        j === 1 ? 0xffffff : 0x490d0b,
        [x, y, z + 0.68],
        [x, y, z + 0.691],
        0.084,
      )
      s.box(metal, black, x, y + 0.094, z + 0.67, 0.21, 0.03, 0.19)
    }
  }
  for (let i = -7; i <= 7; i += 3) s.box(bulb, 0xfde5c6, i, 5.405, z, 0.92, 0.035, 0.16)
}

// Pit lane on the driver's right. The dark recess under the suite overhang is
// actual depth, so the garage equipment moves in parallax through each bay.
function pitBay(s, a, x, z, n, concrete) {
  const closed = rand() < 0.52
  s.box(concrete, 0xababab, x - 6, 2.3, z, 1, 4.6, 7.98)
  s.box(matte, 0x1d2123, x - 3, 0.04, z, 6, 0.08, 7.9)
  s.box(metal, iron, x, 2.15, z - 3.93, 0.62, 4.3, 0.33)
  s.box(matte, red, x + 0.33, 1.9, z - 3.93, 0.05, 3.7, 0.28)
  s.box(metal, black, x + 0.03, 4.02, z, 0.55, 0.73, 8)
  s.sign(a.numbers[n % 12], x + 0.32, 4.01, z - 3.22, 1.2, 0.69, halfPi)
  s.sign(n % 3 === 0 ? a.ad : a.brand, x + 0.32, 4.02, z + 0.38, 5.16, 0.65, halfPi)
  if (closed) {
    s.box(metal, 0x595e64, x - 0.35, 1.84, z, 0.19, 3.7, 7.65)
    for (let j = 0; j < 30; j++)
      s.box(metal, j % 2 === 0 ? iron : steel, x - 0.247, 0.1 + j * 0.12, z, 0.035, 0.012, 7.6)
    s.box(matte, black, x - 0.234, 1.9, z, 0.04, 0.48, 6.57)
    for (let j = -2; j < 3; j++) s.box(metal, iron, x - 0.185, 1.9, z + j * 1.41, 0.03, 0.55, 0.07)
  } else {
    for (let i = 0; i < 4; i++) {
      s.box(bulb, 0xffeee0, x - 1.42, 3.55, z - 2.7 + i * 1.8, 2.7, 0.04, 0.097)
      const dz = z - 2.7 + i * 1.33
      s.box(metal, n % 3 ? red : iron, x - 2.5, 0.57, dz, 1, 1.14, 1.26)
      for (let j = 0; j < 5; j++)
        s.box(metal, black, x - 1.987, 0.15 + 0.18 * j, dz, 0.026, 0.032, 1.2)
      s.box(metal, steel, x - 2.5, 1.164, dz, 1.1, 0.046, 1.29)
    }
    for (let i = 0; i < 5; i++)
      s.rod(matte, black, [x - 0.6, i * 0.29, z + 2.54], [x - 0.6, i * 0.29 + 0.28, z + 2.54], 0.36)
  }
  s.box(concrete, 0xcccccc, x - 3.5, 4.55, z, 10.6, 0.37, 8)
  s.box(metal, aluminium, x + 1.79, 4.59, z, 0.065, 0.5, 8)
  s.box(metal, iron, x - 1, 6.22, z, 0.28, 3.1, 8)
  s.sign(a.windows, x - 0.83, 6.2, z, 8, 2.94, halfPi)
  for (let i = 0; i < 8; i++) {
    s.box(metal, steel, x - 0.808, 6.21, z - 4 + i, 0.11, 3.03, 0.057)
    s.box(metal, steel, x + 1.61, 5.33, z - 4 + i, 0.036, 1.08, 0.035)
  }
  for (let i = 0; i < 4; i++) s.box(metal, steel, x + 1.61, 4.97 + i * 0.3, z, 0.047, 0.045, 8)
  s.box(metal, aluminium, x - 2.45, 7.865, z, 10.5, 0.3, 7.99)
  s.box(metal, black, x + 2.81, 7.89, z, 0.08, 0.28, 7.99)
  for (let i = 0; i < 3; i++) s.box(metal, iron, x + 1, 7.63, z - 3.33 + i * 2.67, 3.55, 0.14, 0.08)
  s.box(metal, 0x363b3e, x - 4.25, 8.98, z, 7.52, 2.08, 8)
  s.sign(a.windows, x - 0.44, 8.94, z, 8, 1.88, halfPi)
  s.box(metal, 0xb7bdc3, x - 3.32, 10.04, z, 10.5, 0.24, 7.99, 0, 0, 0.043)
  for (let i = 0; i < 3; i++)
    s.box(metal, iron, x - 1.05, 9.78, z - 3.78 + i * 2.66, 5.45, 0.12, 0.078, 0, 0, 0.043)
  s.box(metal, steel, x + 1.94, 10.24, z, 0.095, 0.34, 7.98)
}

function grandstand(s, a, z, index) {
  const stair = index % 3 === 1
  const fabric = [0x772927, 0xbd352b, 0xa63026, 0xbb5c46, 0x942c21, 0x963524]
  s.box(matte, 0x434648, 12.58, 1.22, z, 0.52, 2.5, 6)
  s.sign(index % 2 ? a.ad : a.wall, 12.31, 1.87, z, 6, 0.77, -halfPi)
  for (let i = 0; i < 17; i++) {
    const y = 2.57 + i * 0.412,
      x = 13 + i * 0.83
    s.box(matte, 0x787777, x, y, z, 0.85, 0.39, 6)
    s.box(matte, 0x353b3c, x - 0.398, y + 0.188, z, 0.06, 0.038, 6)
    for (let j = 0; j < 11; j++) {
      const dz = z - 2.72 + j * 0.54
      if (stair && j < 3) {
        if (!j) s.box(metal, aluminium, x - 0.25, y + 0.2, z - 2.17, 0.23, 0.093, 1.5)
        continue
      }
      const col = i === 7 || i === 8 ? 0xc0b9a2 : fabric[Math.floor(rand() * fabric.length)]
      s.box(matte, col, x + 0.16, y + 0.58, dz, 0.099, 0.46, 0.463, 0, 0, -0.186)
      s.box(matte, col, x - 0.047, y + 0.381, dz, 0.43, 0.089, 0.46)
    }
  }
  s.box(metal, iron, 25, 11, z - 0.04, 0.39, 9.6, 0.33, 0, 0, -0.14)
  for (const x of [13, 24]) s.box(metal, iron, x, 8.3, z, 0.19, 11, 0.26)
  // cantilevered roof with exposed trusses
  s.box(metal, 0xabafb1, 19.5, 15, z, 17.1, 0.23, 5.99, 0, 0, -0.13)
  s.box(metal, steel, 11, 16.08, z, 0.19, 0.66, 6)
  for (let i = 0; i < 9; i++) {
    let x = 11.2 + i * 1.93,
      y = 15.78 - i * 0.253
    s.box(metal, iron, x, y, z, 0.1, 0.19, 6)
    s.rod(metal, steel, [x, y, z], [x + 0.96, y - 1.29, z], 0.05)
    s.rod(metal, steel, [x + 0.96, y - 1.29, z], [x + 1.93, y - 0.25, z], 0.05)
  }
  s.rod(metal, steel, [11, 14.73, z], [28, 12.48, z], 0.1)
  s.box(bulb, 0xe6f7ff, 11.4, 15.73, z, 0.16, 0.065, 4.7)
  s.box(metal, steel, 12.88, 3.82, z, 0.063, 0.071, 6)
  for (let i = 0; i < 6; i++) s.box(metal, steel, 12.88, 3.2, z - 3 + i, 0.046, 1.25, 0.046)
}
function safety(s, a, x, z, concrete, section, side) {
  const angle = -side * halfPi
  const span = fence.section / fence.panels
  for (let i = 0; i < fence.panels; i++) {
    const p = z + (i + 0.5) * span - fence.section / 2
    s.box(concrete, 0xbfbdb8, x, 0.58, p, 0.56, 1.16, 2.978)
    s.box(metal, iron, x, 1.17, p, 0.42, 0.056, 3)
    s.box(metal, iron, x, 2.625, p - 1.49, 0.091, 3.01, 0.082)
    s.rod(metal, iron, [x, 4.12, p - 1.49], [x - side * 0.62, 4.74, p - 1.49], 0.041)
    s.sign(a.net, x - side * fence.inset, fence.center, p, span, fence.height, angle)
    for (let j = 0; j < 2; j++)
      s.rod(
        metal,
        iron,
        [x - side * (0.31 + j * 0.31), 4.43 + j * 0.31, p - 1.5],
        [x - side * (0.31 + j * 0.31), 4.43 + j * 0.31, p + 1.5],
        0.014,
      )
    if (side === 1) {
      for (let j = 0; j < 3; j++) {
        s.box(metal, 0x939391, x - 0.34, 0.245 + j * 0.27, p, 0.13, 0.26, 2.99)
        s.box(metal, 0xc0c1c0, x - 0.43, 0.25 + j * 0.27, p, 0.07, 0.131, 2.99, 0, 0, 0.32)
        s.box(metal, iron, x - 0.43, 0.206 + j * 0.27, p, 0.067, 0.028, 2.99)
      }
    }
  }
  for (const height of [1.32, 2.79, 4.05])
    s.box(metal, iron, x - side * 0.059, height, z, 0.04, 0.034, 12)
  if (side === -1 || section % 4 !== 0) {
    const panels = [a.brand, a.wall, a.ad, a.brand, a.wall]
    for (const d of [-3, 3])
      s.sign(
        panels[(section + 35) % 5],
        x - side * (side === 1 ? 0.49 : 0.29),
        0.627,
        z + d,
        5.97,
        0.78,
        angle,
      )
  }
  if (section % 3 === 0) {
    const x0 = x + side * 0.74
    s.rod(metal, iron, [x0, 0, z], [x0, 8.48, z], 0.086)
    s.rod(metal, iron, [x0, 8.4, z], [x0 - side * 1.9, 8.67, z], 0.046)
    s.box(metal, black, x0 - side * 1.94, 8.69, z, 0.5, 0.21, 1.32)
    for (let i = -1; i <= 1; i++)
      s.box(bulb, 0xffedde, x0 - side * 1.94, 8.56, z + i * 0.414, 0.42, 0.075, 0.38)
  }
}

export function buildCircuit(scene, maps) {
  const a = signs(),
    concrete = surface(0xffffff, 0.85, 0, { map: maps.cement, normalMap: maps.cementN })
  const s = new Section(scene)
  bridge(s, a, -24)
  for (let i = -24; i <= 7; i++) {
    pitBay(s, a, -20, i * 8, Math.abs(i + 19), concrete)
    if (i === -2 || i === -1 || (i % 4 === 0 && i !== -4)) {
      const x = -19,
        z = i * 8
      s.rod(metal, steel, [x, 10, z], [x, 13.43, z], 0.041)
      const geo = new T.PlaneGeometry(2.34, 1.37, 36, 6)
      const pos = geo.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const d = pos.getX(k) + 1.17
        pos.setXYZ(k, d, pos.getY(k) - d * 0.164, Math.sin(d * 5 + i) * 0.12 * d)
      }
      geo.computeVertexNormals()
      const flag = new T.Mesh(
        geo,
        surface(0xffffff, 0.8, 0, { side: T.DoubleSide, map: flagTexture }),
      )
      flag.castShadow = flag.receiveShadow = true
      flag.position.set(x, 12.67, z)
      flag.rotation.y = 0.56
      scene.add(flag)
    }
  }
  for (let i = -24; i < 10; i++) grandstand(s, a, i * 6, i + 24)
  for (let i = fence.first; i <= fence.last; i++)
    for (let d of [-1, 1])
      safety(s, a, d === 1 ? fence.right : fence.left, i * fence.section, concrete, i, d)
  // Freestanding timing tower with illuminated split positions.
  const x = 10.82,
    z = -59
  s.box(metal, iron, x, 10, z, 1.25, 20, 1.21)
  s.box(matte, black, x, 14, z, 3.2, 15, 2.4)
  for (let i = 0; i < 12; i++) {
    s.sign(a.numbers[i], x - 0.8, 19.5 - i, z + 1.21, 1.27, 0.71)
    for (let j = 0; j < 4; j++)
      s.box(
        i === 2 ? live : bulb,
        0xbcaa71,
        x + 0.1 + j * 0.31,
        19.5 - i,
        z + 1.22,
        0.21,
        0.23,
        0.06,
      )
  }
  s.flush()
  return a.net
}
const flagTexture = new T.DataTexture(
  new Uint8Array([25, 24, 22, 255, 255, 205, 20, 255, 243, 29, 25, 255]),
  3,
  1,
)
flagTexture.needsUpdate = true
flagTexture.colorSpace = T.SRGBColorSpace
