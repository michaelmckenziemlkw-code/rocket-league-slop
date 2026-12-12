import * as T from 'three'
import { aero } from './aero.js'
import drops from './drops.glsl?raw'
import { paint } from './objects.js'

export const finishes = [
  ['Магма', 0xff5010, 0x231e21, 0.47],
  ['Ледник', 0xc7d6de, 0x161b23, 0.68],
  ['Ультрамарин', 0x144ba6, 0x0b121e, 0.55],
  ['Графит', 0x424650, 0x141519, 0.79],
]

export function setFinish(car, index) {
  const [, paint, trim, metal] = finishes[index]
  car.traverse((o) => {
    const m = o.material
    if (!m?.name.startsWith('Paint')) return
    const base = m.name.startsWith('Paint_1') || m.name.startsWith('Paint 1')
    m.color.set(base ? paint : trim)
    m.metalness = base ? metal : 0.45
    m.roughness = base ? 0.245 : 0.33
    m.clearcoat = 1
    m.clearcoatRoughness = 0.095
    m.iridescence = 0
    m.normalScale?.setScalar(0.1)
  })
}

export function buildVehicle(model, scene, wetness) {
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
    if (m.name === 'Glass' || m.name.startsWith('Paint')) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uWetBody = wetness
        shader.vertexShader =
          'varying vec3 vBody;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvBody=(modelMatrix*vec4(position,1.)).xyz;',
          )
        shader.fragmentShader =
          'varying vec3 vBody;uniform float uWetBody;\n' +
          shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\n' + drops,
          )
      }
    }
    if (m.name === 'Glass') {
      m.transmission = 0
      m.transparent = true
      m.opacity = 0.48
      m.color.set(0x26323e)
      m.metalness = 0.18
      m.roughness = 0.055
      m.depthWrite = false
      m.side = T.FrontSide
      m.specularIntensity = 2.2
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
