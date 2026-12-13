import * as T from 'three'
import { paint, Section, surface } from '../objects.js'
import { padRadius } from './trial.js'

// Circular proving ground. All dimensions in metres, with full runoff
// outside the 75 m lane and no solid objects inside the outer barrier.
export function skidpad(scene, art) {
  const site = new T.Group()
  site.visible = false
  scene.add(site)
  const s = new Section(site)
  const concrete = surface(0xffffff, 0.82, 0, { map: art.cement, normalMap: art.cementN })
  const steel = surface(0xffffff, 0.41, 0.69)
  const blue = 0x203142,
    red = 0xef4214,
    white = 0xece9df
  const glass = surface(0x304550, 0.07, 0.38)
  const led = surface(0xfffaf2, 0.4, 0, { emissive: 0xffe6bc, emissiveIntensity: 2.6 })
  const banner = surface(0xffffff, 0.45, 0.05, {
    map: paint(1024, 128, (g, w, h) => {
      g.fillStyle = '#18202a'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ff5a20'
      g.transform(1, 0, -0.3, 1, 55, 0)
      for (let i = 0; i < 3; i++) g.fillRect(i * 36, 0, 24, h)
      g.font = '900 83px Arial'
      g.fillStyle = 'white'
      g.fillText('APEX', 149, 94)
      g.font = 'bold 54px Arial'
      g.fillStyle = '#b8c5cc'
      g.fillText('DYNAMICS LAB', 445, 86)
    }),
  })
  const n = 128,
    r = padRadius
  const length = 2 * r * Math.tan(Math.PI / n)
  for (let i = 0; i < n; i++) {
    const yaw = (i * 2 * Math.PI) / n,
      c = Math.cos(yaw),
      d = Math.sin(yaw)
    const box = (mat, color, radius, y, w, h, depth, t = 0) =>
      s.box(mat, color, d * radius + c * t, y, c * radius - d * t, w, h, depth, 0, yaw)
    box(concrete, 0xa7adb3, r + 0.32, 0.42, length + 0.02, 0.92, 0.64)
    box(steel, i % 4 < 2 ? white : red, r, 0.82, length, 0.14, 0.08)
    if (i % 4 === 0)
      s.sign(banner, d * (r - 0.06), 0.44, c * (r - 0.06), length, 0.6, yaw + Math.PI)
    if (i % 8 === 0) {
      box(steel, 0x697986, r + 1.6, 6, 0.2, 12, 0.2)
      box(steel, blue, r + 1.6, 11.8, 3.8, 0.24, 0.46)
      for (let j = -2; j <= 2; j++) {
        box(steel, blue, r + 1.2, 12, 0.69, 0.66, 0.42, j * 0.76)
        box(led, white, r + 0.98, 12, 0.58, 0.54, 0.04, j * 0.76)
      }
    }
  }
  // Test control and service bays at the north end.
  for (const side of [-1, 1]) {
    const x = side * 20
    s.box(concrete, 0xb6b8bf, x, 2.4, 104, 23, 4.8, 9)
    s.box(steel, blue, x, 4.65, 103, 23.5, 0.5, 11)
    s.box(steel, red, x, 4.82, 97.48, 23.5, 0.09, 0.07)
    for (let i = -1; i <= 1; i++) {
      const a = x + i * 7.4
      s.box(steel, blue, a, 1.95, 99.42, 6.65, 3.9, 0.25)
      for (let j = 0; j < 10; j++)
        s.box(steel, 0x47535e, a, 0.22 + j * 0.35, 99.24, 6.23, 0.33, 0.14)
      s.box(led, white, a, 4.12, 99.19, 3.4, 0.07, 0.13)
    }
  }
  s.box(concrete, 0x888c95, 0, 4.1, 104, 17, 8.2, 9)
  s.box(glass, white, 0, 7.16, 103, 19, 3.1, 10.3)
  for (let i = -6; i <= 6; i++) s.box(steel, blue, 1.56 * i, 7.16, 97.8, 0.1, 3.2, 0.17)
  for (const y of [5.45, 8.84]) s.box(steel, blue, 0, y, 103, 20, 0.36, 11.4)
  s.sign(banner, 0, 4.2, 99.43, 12, 1.5, Math.PI)
  s.rod(steel, white, [0, 9, 104], [0, 16, 104], 0.056)
  s.flush()
  return site
}
