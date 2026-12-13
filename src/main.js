import './style.css'
import { sound } from './audio/sound.js'
import { createSpaScenery } from './drive/scenery.js'
import { buildBumps } from './drive/bumps.js'
import { onPad } from './drive/trial.js'
import { skidpad } from './drive/skidpad.js'
import { course } from './drive/course.js'
import { session } from './drive/session.js'
import { readGraphics, mirrorScales, shadowSizes, performancePanel } from './graphics.js'
import { settingsPanel } from './settings.js'
import * as T from 'three'
import { fetchArt } from './assets.js'
import { buildGarage } from './vehicle.js'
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
  renderer.info.autoReset = false
  const prefs = readGraphics()
  const monitor = performancePanel()
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, innerWidth / innerHeight, 0.055, 1450)
  const rig = cameraRig(camera, canvas, cameraState)
  rig.preset(0, false)
  const art = await fetchArt((v) => progress(v * 0.62))
  progress(0.65, 'Сборка стартовой прямой')
  await nextFrame()
  const circuit = new T.Group()
  scene.add(circuit)
  const site = skidpad(scene, art)
  const bumps = buildBumps(site)
  const net = buildCircuit(circuit, art)
  const road = buildTrack(scene, art, net)
  const garage = buildGarage(art.vehicles, scene, road.uniforms)
  const forest = buildForest(scene, art)
  const sector = createSpaScenery(art, forest.materials)
  scene.add(sector)
  sector.visible = false
  const straightMarkers = course(scene)
  function markers(mode) {
    const pad = onPad(mode)
    bumps.visible = mode === 'bumps'
    const spa = mode === 'spa'
    straightMarkers(pad || spa ? null : mode)
    if (site.visible === pad && sector.visible === spa) return
    sector.visible = spa
    circuit.visible = !pad
    site.visible = pad
    forest.pad(pad, spa)
    road.pad(pad, spa)
    pending ??= weather
  }
  const light = lighting(scene, art, renderer, garage.root, road, forest)
  const rain = drizzle(scene)
  const post = film(renderer)
  let dir,
    weather = 'sunset',
    pending = null,
    exposure = 0,
    aperture = 0.17
  let dirty = true,
    reflectionDirty = true
  function select(key) {
    weather = key
    rain.rain.visible = false
    dir = light.select(key, prefs.fog / 100, prefs.reflections)
    monitor.reset()
    post.u.warm.value = +(key === 'sunset')
    post.u.cold.value = +(key === 'rain')
    rain.rain.visible = key === 'rain'
    dirty = reflectionDirty = true
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    camera.aspect = w / h
    camera.far = prefs.distance
    if (drive.active) drive.resize()
    else rig.resize()
    forest.density(prefs.trees / 100)
    sector.density(prefs.trees / 100)
    light.configure(
      shadowSizes[prefs.shadows],
      (presets[weather].density * prefs.fog) / 100,
      prefs.trees,
    )
    if (light.needsProbe(prefs.reflections)) pending ??= weather
    monitor.reset()
    // Cap the HDR multisample buffers on Retina and UHD displays.
    const scale = Math.min((devicePixelRatio * prefs.scale) / 100, Math.sqrt(4400000 / (w * h)), 2)
    const width = Math.round(w * scale),
      height = Math.round(h * scale)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    const mirror = mirrorScales[prefs.reflections]
    road.rt.setSize(Math.ceil(width * mirror), Math.ceil(height * mirror))
    post.resize(width, height)
    dirty = reflectionDirty = true
  }
  function render(time) {
    renderer.info.reset()
    camera.updateMatrixWorld()
    if (sector.visible) sector.follow(camera.position)
    light.follow(camera.position)
    road.uniforms.uTime.value = rain.time.value = time
    if (road.uniforms.uDamp.value > 0 && reflectionDirty) {
      rain.rain.visible = false
      road.reflect(renderer, camera)
      rain.rain.visible = weather === 'rain'
    }
    post.u.exposure.value = presets[weather].exposure * 2 ** exposure
    post.u.lens.value.set(camera.near, camera.far, drive.active ? 0 : rig.focus, aperture)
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
  let reconfigure = false
  settingsPanel(prefs, () => {
    reconfigure = true
  })
  let selected, color
  bindUI({
    monitor,
    rig,
    weather,
    changeSky: (key) => {
      pending = key
    },
    choose: (car, index) => {
      selected = car
      color = index
      if (garage.display(car, index)) {
        light.invalidate()
        monitor.reset()
      }
      reflectionDirty = dirty = true
    },
    lens: (ev, amount) => {
      exposure = ev
      aperture = amount
      dirty = true
    },
    download,
  })
  const audio = sound(() => pending ?? weather)
  const drive = session({
    audio,
    garage,
    camera,
    rig,
    light,
    monitor,
    markers,
    weather: () => pending ?? weather,
    restore: () => {
      garage.display(selected, color)
      dirty = reflectionDirty = true
    },
  })
  size()
  reconfigure = false
  window.addEventListener('resize', () => {
    reconfigure = true
  })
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
    if (reconfigure) {
      size()
      reconfigure = false
    }
    if (pending) {
      select(pending)
      pending = null
    }
    if (drive.update(dt) || (!drive.active && rig.update(dt))) dirty = reflectionDirty = true
    if (!drive.active) audio.garage(selected, camera)
    if (dirty || weather === 'rain' || monitor.active) {
      render(ms / 1000)
      monitor.sample(ms, renderer)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
main().catch(failed)
