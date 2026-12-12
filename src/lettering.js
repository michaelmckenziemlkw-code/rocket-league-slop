import * as T from 'three'
import { paint, rng, surface } from './objects.js'

function panel(draw, w = 2048, h = 256) {
  const map = paint(w, h, draw)
  return surface(0xffffff, 0.5, 0.1, { map, emissiveMap: map, emissive: 0x32353a })
}

function stripes(g, x, y, w, h) {
  g.save()
  g.translate(x, y)
  g.transform(1, 0, -0.42, 1, 0, 0)
  ;['#202124', '#ffce21', '#ed2916'].forEach((col, i) => {
    g.fillStyle = col
    g.fillRect(w * i, 0, w, h)
  })
  g.restore()
}

function ink(g, txt, x, y, size, color = '#f4f4ef', max = 2048) {
  g.fillStyle = color
  g.font = 'italic 1000 ' + size + 'px Arial, sans-serif'
  g.fillText(txt, x, y, max)
}

function checker(g, x, y, s) {
  g.save()
  g.translate(x, y)
  g.transform(1, 0, -0.38, 1, 0, 0)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      if ((i + j) % 2 === 0) {
        g.fillStyle = '#eee'
        g.fillRect(i * s, j * s, s, s)
      }
    }
  g.restore()
}

export function signs() {
  const bridge = panel((g, w, h) => {
    g.fillStyle = '#181e24'
    g.fillRect(0, 0, w, h)
    stripes(g, 35, 0, 68, h)
    checker(g, 1780, 62, 32)
    ink(g, 'CIRCUIT DE', 290, 78, 50, '#c7cace')
    ink(g, 'SPA-FRANCORCHAMPS', 257, 208, 142, '#fff', 1420)
    g.fillStyle = '#df3322'
    g.fillRect(675, 58, 1024, 10)
  })
  const wall = panel((g, w, h) => {
    g.fillStyle = '#f1ede0'
    g.fillRect(0, 0, w, h)
    stripes(g, 64, 0, 84, h)
    ink(g, 'SPA', 325, 202, 210, '#191d23')
    ink(g, 'FRANCORCHAMPS', 779, 192, 132, '#191d23', 1190)
  })
  const brand = panel((g, w, h) => {
    g.fillStyle = '#131b25'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i === 3 ? '#ffc42e' : '#f34612'
      g.beginPath()
      g.moveTo(80 + i * 67, 223)
      g.lineTo(225 + i * 67, 31)
      g.lineTo(275 + i * 67, 31)
      g.lineTo(135 + i * 67, 223)
      g.fill()
    }
    ink(g, 'APEX', 510, 205, 212)
    ink(g, 'MOTORSPORT', 1135, 193, 118, '#edf1ee', 825)
  })
  const ad = panel((g, w, h) => {
    g.fillStyle = '#cb2916'
    g.fillRect(0, 0, w, h)
    checker(g, 89, 55, 36)
    ink(g, 'EAU ROUGE', 432, 201, 206)
    g.fillStyle = '#fdf2d5'
    g.fillRect(1740, 0, 24, h)
    g.fillRect(1782, 0, 98, h)
  })
  const random = rng(411)
  const windows = panel((g, w, h) => {
    g.fillStyle = '#080e10'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 18; j++) {
        g.fillStyle = i % 3 === 0 ? '#364451' : '#22303a'
        g.fillRect((i * w) / 8 + 7, j * 13 + 1, w / 8 - 11, 7)
        if (j === 4 || j === 6) {
          g.fillStyle = random() > 0.37 ? '#fce9bf' : '#2f424e'
          g.fillRect((i * w) / 8 + 38, j * 13 + 1, w / 8 - 73, 4)
        }
      }
    const l = g.createLinearGradient(0, 0, 0, h)
    l.addColorStop(0, '#55697e')
    l.addColorStop(0.4, '#748ca6ae')
    l.addColorStop(0.48, '#18262ce3')
    l.addColorStop(1, '#0c1820ca')
    g.fillStyle = l
    g.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 128) {
      g.fillStyle = '#b4c6de'
      g.fillRect(x + 4, 0, 2, h)
      g.fillStyle = '#14171a'
      g.fillRect(x, 0, 4, h)
    }
  })
  windows.metalness = 0.43
  windows.roughness = 0.16
  const mesh = paint(128, 128, (g, w, h) => {
    for (let i = 0; i < 2; i++) {
      g.strokeStyle = i === 0 ? '#282d30' : '#a6b0bd'
      g.lineWidth = i === 0 ? 6 : 2
      g.beginPath()
      g.moveTo(0, i)
      g.lineTo(128, 128 + i)
      g.moveTo(0, 128 + i)
      g.lineTo(128, i)
      g.stroke()
    }
  })
  mesh.repeat.set(10, 9)
  const net = new T.MeshBasicMaterial({
    map: mesh,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.63,
    depthWrite: false,
    forceSinglePass: true,
  })
  const numbers = Array.from({ length: 12 }, (_, i) =>
    panel((g, w, h) => {
      g.fillStyle = '#191e22'
      g.fillRect(0, 0, w, h)
      stripes(g, 26, 0, 32, h)
      ink(g, String(i + 1).padStart(2, '0'), 135, 206, 206, '#fff', 260)
    }, 448),
  )
  return { bridge, wall, brand, ad, windows, net, numbers }
}
