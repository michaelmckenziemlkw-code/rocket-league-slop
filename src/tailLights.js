import * as T from 'three'
import { paint } from './objects.js'

// Project both halves of the 997 onto the same oblique plane in the
// model's rest pose. The lamp wraps around the quarter panel, so a rear
// projection alone would stretch the last few LED cells along the flank.
export function lensUV(mesh) {
  const pos = mesh.geometry.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  const p = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
    const x = Math.abs(p.x) - 0.39 + 0.76 * (p.z + 2.12)
    uv.setXY(i, (10 + x * 1200) / 940, 1 - (10 + (0.79 - p.y) * 1300) / 220)
  }
  mesh.geometry.setAttribute('uv', uv)
}

// Separate reflected and emitted light so the clear section stays silver
// under braking. Mipmaps filter the individual optics in the chase camera.
function optics(lit) {
  return paint(940, 220, (g) => {
    const gradient = (top, bottom, colors) => {
      const fill = g.createLinearGradient(0, top, 0, bottom)
      colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c))
      return fill
    }
    const fill = (path, color) => {
      g.fillStyle = color
      g.fill(path)
    }
    const stroke = (path, color, width) => {
      g.strokeStyle = color
      g.lineWidth = width
      g.lineJoin = g.lineCap = 'round'
      g.stroke(path)
    }
    g.fillStyle = lit ? '#000' : '#220510'
    g.fillRect(0, 0, 940, 220)
    const shell = new Path2D('M77 155 L180 51 Q538 52 846 113 Q725 192 207 201 Q146 196 77 155 Z')
    if (!lit) {
      fill(shell, gradient(50, 203, ['#fc3541', '#720011', '#28040c', '#a60518', '#46000a']))
      stroke(shell, '#790518', 5)
    }
    const guide = new Path2D(
      'M161 92 L191 64 Q495 62 807 115 Q667 179 229 189 Q162 187 107 154 L138 119',
    )
    stroke(guide, lit ? '#650007' : '#680616', 21)
    stroke(guide, lit ? '#ef0010' : '#ee1222', 10)
    stroke(guide, lit ? '#ff161d' : '#ff7778', 3)
    const clear = new Path2D(
      'M148 147 L183 122 Q432 126 703 132 Q574 164 247 171 Q190 169 148 147 Z',
    )
    if (!lit) {
      stroke(clear, '#2b0109', 13)
      stroke(clear, '#f0383e', 4)
      fill(clear, gradient(123, 170, ['#515262', '#fafbfc', '#9899a3', '#434555', '#d8dfe2']))
      g.save()
      g.clip(clear)
      for (let x = 149; x < 704; x += 8) {
        g.fillStyle = '#16141d99'
        g.fillRect(x, 120, 3, 60)
        g.fillStyle = '#ffffffaa'
        g.fillRect(x + 4, 120, 2, 60)
      }
      g.fillStyle = '#280b1660'
      for (let y = 131; y < 171; y += 9) g.fillRect(145, y, 560, 1.5)
      g.restore()
    }
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 18; i++) {
        const t = i / 17
        const x = 201 + 538 * t - row * 28
        const y = 85 + 28 * t * t + row * (22 - 12 * t * t)
        const h = 10 - 5 * t * t
        g.save()
        g.translate(x, y)
        g.rotate(0.1 * t)
        g.scale(1, h / 10)
        const cell = new Path2D()
        cell.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2)
        fill(
          cell,
          lit ? '#ad000a' : gradient(-10, 10, ['#46000b', '#ed1825', '#940414', '#ff5551']),
        )
        stroke(cell, lit ? '#470006' : '#35020a', 2)
        const core = new Path2D()
        core.roundRect(-8, -5, 16, 10, 4)
        fill(core, lit ? '#ff3525' : '#ac101d')
        g.restore()
      }
    }
  })
}

export const runningIntensity = 0.62

export function tailLights() {
  return new T.MeshPhysicalMaterial({
    name: 'RedLamp',
    map: optics(false),
    emissiveMap: optics(true),
    emissive: 0xffffff,
    emissiveIntensity: runningIntensity,
    metalness: 0.22,
    roughness: 0.23,
    clearcoat: 1,
    clearcoatRoughness: 0.095,
    side: T.DoubleSide,
  })
}
