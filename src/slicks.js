import * as T from 'three'
import { paint, rng } from './objects.js'

// Use the same compound markings on either side, with the letters following the bead.
function sidewall() {
  return paint(1024, 1024, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2)
    ctx.fillStyle = '#242528'
    ctx.fillRect(-512, -512, 1024, 1024)
    for (const [radius, thickness, color] of [
      [504, 3, '#15171a'],
      [484, 8, '#ffcb36'],
      [391, 3, '#373739'],
      [372, 4, '#101013'],
    ]) {
      ctx.lineWidth = thickness
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    function arcLabel(text, angle, size, stride, color) {
      ctx.save()
      ctx.font = 'italic 900 ' + size + 'px Arial,sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color
      ctx.rotate(angle - (stride * (text.length - 1)) / 2)
      for (const ch of text) {
        ctx.fillText(ch, 0, -432)
        ctx.rotate(stride)
      }
      ctx.restore()
    }
    for (const angle of [0, Math.PI]) {
      arcLabel('A P E X', angle, 79, 0.115, '#ffd341')
      arcLabel('SLICK   M', angle + 1.57, 37, 0.069, '#e1e2db')
    }
  })
}
function surface(color, roughness, metalness = 0, extra = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}
function revolve(profile) {
  return new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(r, z)),
    112,
  ).rotateX(Math.PI / 2)
}
export function fitWheels(car, axles) {
  const random = rng(237)
  const grain = paint(1024, 256, (g, w, h) => {
    for (let i = 0; i < h; i++) {
      const wear = random() * 22
      for (let j = 0; j < w; j++) {
        const v = 90 + wear + random() * 54
        g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
        g.fillRect(j, i, 1, 1)
      }
    }
  })
  grain.colorSpace = T.NoColorSpace
  const rubber = surface(0x323132, 0.69, 0, { name: 'Slick', bumpMap: grain, bumpScale: 0.00055 })
  const side = surface(0xffffff, 0.62, 0, { map: sidewall() })
  const magnesium = surface(0x70747b, 0.23, 0.91, { name: 'Magnesium' })
  const carbon = surface(0x2d3034, 0.37, 0.27, { name: 'Carbon' })
  for (const [axle, x, z, width] of [
    ['Front', axles[0], axles[1], 0.305],
    ['Rear', axles[2], axles[3], 0.405],
  ]) {
    const d = width / 2
    const wheel = new T.Group()
    function add(geometry, material, depth = 0) {
      const o = new T.Mesh(geometry, material)
      o.position.z = depth
      o.castShadow = o.receiveShadow = true
      wheel.add(o)
      return o
    }
    // The local Z axis runs outwards through the hub. Curved shoulders meet the flat sidewall.
    add(
      revolve([
        [0.002, -d + 0.012],
        [0.237, -d + 0.012],
        [0.25, -d],
        [0.318, -d],
        [0.338, -d + 0.003],
        [0.352, -d + 0.011],
        [0.358, -d + 0.023],
        [0.36, -d + 0.04],
        [0.36, d - 0.04],
        [0.358, d - 0.023],
        [0.352, d - 0.011],
        [0.338, d - 0.003],
        [0.318, d],
        [0.246, d],
        [0.23, d - 0.016],
        [0.002, d - 0.016],
      ]),
      rubber,
    )
    add(new T.RingGeometry(0.243, 0.324, 112), side, d + 0.0005)
    add(
      revolve([
        [0.251, d - 0.009],
        [0.248, d + 0.002],
        [0.24, d + 0.003],
        [0.235, d - 0.004],
        [0.213, d - 0.008],
      ]),
      magnesium,
    )
    add(
      revolve([
        [0.236, d - 0.01],
        [0.222, d - 0.003],
        [0.205, d - 0.005],
        [0.096, d - 0.012],
        [0.081, d - 0.008],
        [0.06, d - 0.006],
        [0.046, d - 0.014],
        [0.001, d - 0.014],
      ]),
      carbon,
    )
    add(new T.TorusGeometry(0.216, 0.0025, 8, 96), magnesium, d - 0.003)
    add(new T.TorusGeometry(0.056, 0.006, 10, 64), magnesium, d - 0.005)
    add(
      new T.CylinderGeometry(0.045, 0.045, 0.02, 12).rotateX(Math.PI / 2),
      surface(0xc8a36a, 0.32, 0.82),
      d - 0.006,
    )
    add(new T.CircleGeometry(0.025, 40), carbon, d + 0.005)
    for (const sign of [-1, 1]) {
      const group = wheel.clone()
      group.name = 'Wheel' + axle + (sign > 0 ? 'Left' : 'Right')
      group.position.set(sign * x, 0.361, z)
      group.rotation.y = (sign * Math.PI) / 2
      car.add(group)
    }
  }
}
