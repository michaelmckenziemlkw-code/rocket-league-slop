import { lensUV, tailLights } from './tailLights.js'
import * as T from 'three'
import { chassis } from './drive/chassis.js'
import { aero } from './aero.js'
import livery from './livery.glsl?raw'
import { detailGarage } from './coachwork.js'
import { paint } from './objects.js'

import { finishes, cars } from './garage.js'
import { fitWheels } from './slicks.js'

export function setFinish(car, index) {
  const [, paint, trim, metal, rough, coat] = finishes[index]
  car.traverse((o) => {
    const m = o.material
    if (!m?.name.startsWith('Paint')) return
    const base = m.name.startsWith('Paint_1') || m.name.startsWith('Paint 1')
    m.color.set(base ? paint : trim)
    m.metalness = base ? metal : 0.45
    m.roughness = base ? rough : 0.32
    m.clearcoat = base ? 1 : 0.68
    m.clearcoatRoughness = base ? coat : 0.16
    m.iridescence = 0
    m.normalScale?.setScalar(0.18)
  })
}

function lettering(text, w, h, background = false) {
  return paint(w, h, (g) => {
    if (background) {
      g.fillStyle = '#11151c'
      g.fillRect(0, 0, w, h)
    }
    g.font = '900 italic ' + h + 'px Arial,sans-serif'
    g.fillStyle = 'white'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, w / 2, h * 0.54, w * 0.91)
  })
}

function teamGraphics(m) {
  const logo = { value: lettering('A P E X', 768, 166) }
  const number = { value: lettering('27', 256, 256) }
  m.customProgramCacheKey = () => 'race-livery'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTeam = logo
    shader.uniforms.uNumber = number
    shader.fragmentShader =
      'uniform sampler2D uTeam,uNumber;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' + livery,
      )
  }
}

// The original 997 has blank front and rear plates. Give each side upright local UVs.
function plates(o, m) {
  const pos = o.geometry.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  const p = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
    uv.setXY(
      i,
      0.5 + (Math.sign(p.z) * p.x) / 0.418,
      0.5 + (p.y - (p.z > 0 ? 0.44 : 0.463)) / 0.113,
    )
  }
  o.geometry.setAttribute('uv', uv)
  m.map = lettering('GT3 RS', 512, 112, true)
  m.color.set(0xffffff)
}

function concept(model, scene) {
  // Register the tyre contact patches against the actual vertices, not rotated AABBs.
  const box = new T.Box3().setFromObject(model, true)
  const center = box.getCenter(new T.Vector3())
  model.position.set(-center.x, -box.min.y + 0.002, -center.z)
  const car = new T.Group()
  car.add(model)
  scene.add(car)
  const plate = paint(768, 220, (g, w, h) => {
    g.fillStyle = '#14171c'
    g.fillRect(0, 0, w, h)
    g.font = '900 italic 122px sans-serif'
    g.fillStyle = 'white'
    g.textAlign = 'center'
    g.fillText('G E N E S I S', w / 2, 152, w - 70)
  })
  plate.flipY = false
  model.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    const m = o.material
    m.envMapIntensity = 1
    if (m.name === 'Glass') {
      m.transmission = 0
      m.transparent = true
      m.opacity = 0.48
      m.color.set(0x26323e)
      m.metalness = 0
      m.roughness = 0.055
      m.depthWrite = false
      m.side = T.FrontSide
      m.specularIntensity = 1.65
    }
    if (m.name === 'Headlight') {
      m.emissive.set(0xcbe5ff)
      m.emissiveIntensity = 9
    }
    if (m.name === 'Brakelight') {
      m.emissive.set(0xff0810)
      m.emissiveIntensity = 5
    }
    if (m.name === 'License') {
      m.map = plate
      m.color.set(0xffffff)
    }
    if (m.name === 'Rim1' || m.name === 'Rim2') {
      m.roughness = 0.29
      m.metalness = 0.72
      if (m.name === 'Rim1') m.color.set(0x88796c)
    }
  })
  aero(car)
  setFinish(car, 0)
  return car
}

// Named roles in the optimised GLBs. Values are sRGB, microfacet roughness and metalness.
const surfaces = {
  Paint_1: [0xffffff, 0.25, 0.5],
  Graphite: [0x252931, 0.36, 0.48],
  Matte: [0x111419, 0.58, 0.07],
  Carbon: [0x25272a, 0.41, 0.19],
  Tint: [0x0b141a, 0.054, 0],
  RearGlass: [0x0c1017, 0.063, 0],
  Tail: [0x96051a, 0.14, 0.29, 0xfa0210, 0.37],
  Led: [0xe0ebff, 0.1, 0.4, 0xc3e6ff, 10],
  RedLamp: [0xe10712, 0.1, 0.36, 0xff0008, 4],
  Chrome: [0xecf1f8, 0.11, 0.99],
  Metal: [0x555962, 0.215, 0.9],
  Silver: [0xadb3ba, 0.285, 0.94],
  Yellow: [0xffba04, 0.26, 0.4],
  Rotor: [0x9b9792, 0.35, 0.9],
  Rubber: [0x262525, 0.72, 0],
  Caliper: [0xaeb0b6, 0.43, 0.65],
  Plate: [0x141519, 0.3, 0.28],
  Amber: [0xff9900, 0.18, 0.3],
  Interior: [0x1e2025, 0.67, 0],
  Lens: [0xabc6db, 0.08, 0.28],
}
function finishModel(model, id) {
  model.updateMatrixWorld(true)
  const lamps = id === 'gt3' && tailLights()
  model.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (lamps && (name === 'Tail' || name === 'RedLamp')) {
      lensUV(o)
      o.material = lamps
      o.castShadow = o.receiveShadow = true
      return
    }
    const [color, roughness, metalness, emissive = 0, emissiveIntensity = 0] = surfaces[name]
    const body = name === 'Paint_1' || name === 'Tint' || name === 'RearGlass'
    const Material = body || name === 'Carbon' ? T.MeshPhysicalMaterial : T.MeshStandardMaterial
    const m = new Material({
      name,
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
      side: T.DoubleSide,
    })
    if (id === 'formula' && name === 'Paint_1') teamGraphics(m)
    if (name === 'Tint' || name === 'RearGlass') m.ior = 1.52
    if (name === 'Carbon') {
      m.clearcoat = 0.7
      m.clearcoatRoughness = 0.145
    }
    if (name === 'Plate' && id === 'gt3') plates(o, m)
    if (name === 'Lens')
      Object.assign(m, { transparent: true, opacity: 0.18, depthWrite: false, side: T.FrontSide })
    o.castShadow = name !== 'Lens'
    o.receiveShadow = true
    o.material = m
  })
}
export function buildGarage(models, scene, uniforms) {
  const root = new T.Group()
  scene.add(root)
  const fleet = {}
  for (const { id, axles } of cars) {
    const model = models[id]
    if (id === 'car') fleet[id] = concept(model, root)
    else {
      finishModel(model, id)
      if (id === 'formula') fitWheels(model, axles)
      root.add(model)
      fleet[id] = model
    }
    fleet[id].visible = false
  }
  detailGarage(root, uniforms)
  const motion = chassis(fleet.gt3, cars.find((c) => c.id === 'gt3').axles, root, uniforms)
  fleet.gt3.visible = true
  fleet.gt3 = motion.holder
  fleet.gt3.visible = false
  root.add(fleet.gt3)
  let current
  function display(car, index) {
    const next = fleet[car.id]
    setFinish(next, index)
    if (current === next) return false
    if (current) current.visible = false
    current = next
    current.visible = true
    uniforms.uAxles.value.fromArray(car.axles)
    uniforms.uFloor.value.fromArray(car.floor)
    uniforms.uLights.value = car.headlights
    return true
  }
  return { root, display, pose: motion.pose }
}
