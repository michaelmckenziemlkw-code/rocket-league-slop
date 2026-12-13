import * as T from 'three'
import { paint, Section, surface } from '../objects.js'
import { signs } from '../lettering.js'
import { buildStands } from './scenery-stands.js'
import { buildWalls, edge } from './scenery-fence.js'
import { valley } from './scenery-terrain.js'
import { plantForest } from './scenery-woods.js'
import { SPA_FINISH, spaPoint } from './spa.js'

const { PI } = Math
const iron = 0x343b40,
  gray = 0xacb1b1,
  white = 0xe9e9dc

function board(text, wide = false) {
  const map = paint(wide ? 2048 : 512, 256, (g, w, h) => {
    g.fillStyle = wide ? '#181f28' : '#f3f5ef'
    g.fillRect(0, 0, w, h)
    if (wide) {
      for (const x of [0, w - 288]) {
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 4; j++) {
            g.fillStyle = (i + j) % 2 ? '#f5f4ec' : '#24262a'
            g.fillRect(x + 48 * i, j * 64, 48, 64)
          }
      }
    }
    g.fillStyle = wide ? '#eff0ef' : '#151818'
    g.font = wide ? 'italic 900 163px Arial' : '900 227px Arial'
    g.textAlign = 'center'
    g.fillText(text, w / 2, wide ? 185 : 209, wide ? w - 640 : w - 35)
  })
  return surface(0xffffff, 0.6, 0.04, { map })
}

function bridge(site, kit, t, finish) {
  const { metal, matte } = kit
  const p = spaPoint(t)
  const local = new T.Group()
  local.rotation.y = p.yaw
  local.position.set(p.x, p.y, p.z)
  site.add(local)
  const s = new Section(local)
  const l = p.left + 1.6,
    r = p.right + 1.6
  const span = l + r
  const mid = (l - r) * 0.5
  const face = finish ? board('KEMMEL   /   FINISH', true) : kit.signs.bridge
  for (const x of [l, -r]) {
    s.box(matte, iron, x, 2.4, 0, 1.08, 11.8, 1.55)
    for (const z of [-0.86, 0.86]) {
      s.box(metal, gray, x, 2.4, z, 1.25, 11.8, 0.16)
      s.box(metal, iron, x, 2.4, z * 1.12, 0.26, 11.8, 0.052)
    }
  }
  s.box(metal, finish ? iron : white, mid, 6.91, 0, span + 1.73, 2.18, 2.14)
  for (const sign of [-1, 1]) {
    const z = sign * 1.1
    s.sign(face, mid, 6.91, z, finish ? span + 1.61 : 22.2, 2.13, sign > 0 ? 0 : PI)
    for (const y of [5.82, 8.05, 8.64]) s.box(metal, gray, mid, y, z, span + 1.77, 0.068, 0.09)
    for (let i = -r; i <= l; i += 1.2) s.box(metal, gray, i, 8.28, z, 0.047, 0.83, 0.048)
  }
  for (let i = -r; i < l; i += 0.95) s.box(metal, iron, i, 5.75, 0, 0.073, 0.155, 2.23)
  for (let x = -2; x <= 2; x++) {
    s.box(metal, iron, x * 0.49, 5.46, 0, 0.46, 0.65, 0.4)
    for (let j = 0; j < 2; j++) {
      const y = 5.32 + j * 0.26
      s.rod(matte, j ? 0x641c14 : 0x1c4930, [x * 0.49, y, -0.23], [x * 0.49, y, -0.2], 0.104)
    }
  }
  s.flush()
}

function distanceBoards(site, kit) {
  const s = new Section(site)
  for (const distance of [150, 100, 50]) {
    const p = edge(248 - distance, 1, 1.1)
    const panel = board(String(distance))
    s.box(kit.metal, iron, p.x, p.y + 1.5, p.z, 0.12, 7, 0.19)
    s.box(kit.metal, iron, p.x, p.y + 4.89, p.z, 2.28, 1.19, 0.16)
    s.sign(panel, p.x, p.y + 4.89, p.z - 0.09, 2.21, 1.12, PI)
  }
  s.flush()
}

// A separate site lets the garage and lab keep their original terrain.
// Reusing these materials also keeps the same HDR sky and atmospheric
// perspective at the far clipping plane under all three weather presets.
export function createSpaScenery(art, materials) {
  const site = new T.Group()
  site.name = 'Spa · Ardennes'
  const stone = art.cement.clone()
  stone.repeat.set(14, 3)
  stone.needsUpdate = true
  const relief = art.cementN.clone()
  relief.repeat.copy(stone.repeat)
  relief.needsUpdate = true
  const kit = {
    concrete: surface(0xffffff, 0.86, 0, { map: stone, normalMap: relief }),
    metal: surface(0xffffff, 0.44, 0.54),
    matte: surface(0xffffff, 0.81, 0.06),
    glass: surface(0x899aa7, 0.16, 0.41),
    signs: signs(),
  }
  const land = valley()
  const ground = new T.Mesh(land.geo, materials[0])
  ground.receiveShadow = true
  site.add(ground)
  buildWalls(site, art, kit.signs.net, kit.metal, kit.signs)
  buildStands(site, kit)
  bridge(site, kit, 687, false)
  bridge(site, kit, SPA_FINISH, true)
  distanceBoards(site, kit)
  Object.assign(site, plantForest(site, land, materials[2]))
  return site
}
