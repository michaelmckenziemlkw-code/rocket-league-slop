import './style.css'
import * as T from 'three'
import { fetchArt } from './assets.js'
import { buildVehicle, setFinish } from './vehicle.js'
import { buildForest } from './forest.js'
import { buildTrack } from './track.js'
import { buildCircuit } from './architecture.js'
import { lighting, presets, drizzle } from './weather.js'
import { film } from './film.js'
import { cameraRig } from './camera.js'
import { bindUI, cameraState, toast } from './interface.js'

const $ = (id) => document.getElementById(id)
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
function progress(p, message) {
  $('progress').style.width = Math.round(100 * p) + '%'
  if (message) $('stage').textContent = message
}
function failed(error) {
  console.error(error)
  $('loading').hidden = false
  $('stage').textContent = 'Не удалось открыть сцену. ' + error.message
}
async function main() {
  const canvas = $('view')
  const gl = canvas.getContext('webgl2', {
    powerPreference: 'high-performance',
    alpha: false,
    antialias: false,
  })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
    throw Error('Нужны WebGL 2, поддержка HDR-буферов и аппаратное ускорение браузера.')
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    failed(new Error('Потерян графический контекст. Перезагрузите страницу.'))
  })
  const renderer = new T.WebGLRenderer({ canvas, context: gl })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, innerWidth / innerHeight, 0.055, 1450)
  const rig = cameraRig(camera, canvas, cameraState)
  rig.preset(0, false)
  const art = await fetchArt((v) => progress(v * 0.62))
  progress(0.65, 'Сборка стартовой прямой')
  await nextFrame()
  const road = buildTrack(scene, art)
  const car = buildVehicle(art.vehicle, scene, road.uniforms.uRain)
  const land = buildForest(scene, art)
  buildCircuit(scene, art)
  const light = lighting(scene, art, renderer, car, road)
  const rain = drizzle(scene)
  const post = film(renderer)
  let dir,
    weather = 'sunset',
    pending = null,
    exposure = 0,
    aperture = 0.32
  let dirty = true,
    reflectionDirty = true
  function select(key) {
    weather = key
    rain.rain.visible = false
    dir = light.select(key)
    post.u.warm.value = +(key === 'sunset')
    post.u.cold.value = +(key === 'rain')
    rain.rain.visible = key === 'rain'
    dirty = reflectionDirty = true
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    camera.aspect = w / h
    rig.resize()
    // Cap the HDR multisample buffers on Retina and UHD displays.
    const scale = Math.min(devicePixelRatio, Math.sqrt(2950000 / (w * h)), 2)
    const width = Math.round(w * scale),
      height = Math.round(h * scale)
    renderer.setSize(width, height, false)
    road.rt.setSize(Math.ceil(width * 0.76), Math.ceil(height * 0.76))
    post.resize(width, height)
    dirty = reflectionDirty = true
  }
  function render(time) {
    camera.updateMatrixWorld()
    light.follow(camera.position)
    road.uniforms.uTime.value = rain.time.value = time
    if (road.uniforms.uDamp.value > 0 && reflectionDirty) {
      land.visible = rain.rain.visible = false
      road.reflect(renderer, camera)
      land.visible = true
      rain.rain.visible = weather === 'rain'
    }
    post.u.exposure.value = presets[weather].exposure * 2 ** exposure
    post.u.lens.value.set(camera.near, camera.far, rig.focus, aperture)
    post.render(scene, camera, dir)
    reflectionDirty = dirty = false
  }
  function download() {
    render(performance.now() / 1000)
    canvas.toBlob((blob) => {
      if (!blob) {
        toast('Не удалось сохранить кадр')
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'Genesis-Spa-' + weather + '-' + Date.now() + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    }, 'image/png')
  }
  bindUI({
    rig,
    weather,
    changeSky: (key) => {
      pending = key
    },
    color: (index) => {
      setFinish(car, index)
      reflectionDirty = dirty = true
    },
    lens: (ev, amount) => {
      exposure = ev
      aperture = amount
      dirty = true
    },
    download,
  })
  size()
  window.addEventListener('resize', size)
  progress(0.78, 'Расчёт освещения и отражений')
  await nextFrame()
  select(weather)
  progress(0.93, 'Подготовка первого кадра')
  await nextFrame()
  rig.update(0)
  render(0)
  await nextFrame()
  progress(1)
  await nextFrame()
  $('loading').hidden = true
  $('hud').hidden = false
  let last = performance.now()
  function frame(ms) {
    const dt = Math.min(0.09, (ms - last) / 1000)
    last = ms
    if (pending) {
      select(pending)
      pending = null
    }
    if (rig.update(dt)) dirty = reflectionDirty = true
    if (dirty || weather === 'rain') render(ms / 1000)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
main().catch(failed)
