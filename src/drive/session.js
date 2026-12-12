import { cars, preferences } from '../garage.js'
import { shift, STEP } from './gt3.js'
import { newTrial, stepTrial, offset } from './trial.js'
import { instruments } from './panel.js'

const $ = (id) => document.getElementById(id)
const settingsKey = 'apex.genesis.trials.v1'
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}
const clamp = (x, l, h) => Math.max(l, Math.min(x, h))
function axis(value = 0) {
  return Math.sign(value) * Math.pow(Math.max(0, (Math.abs(value) - 0.075) / 0.925), 1.75)
}
function controller() {
  try {
    return [...navigator.getGamepads()].find((p) => p?.mapping === 'standard')
  } catch {
    return null
  }
}

export function session({ garage, rig, camera, light, weather, restore, markers, monitor }) {
  const { root, el, pause, configure, update: draw } = instruments()
  const porsche = cars.find((c) => c.id === 'gt3')
  const saved = read(settingsKey)
  const prefs = {
    auto: saved?.auto !== false,
    tc: saved?.tc !== false,
    abs: saved?.abs !== false,
    roof: !!saved?.roof,
  }
  const keys = new Set()
  let trial,
    acc,
    keySteer,
    heading,
    look,
    recorded,
    previousButtons = [],
    usePad = false
  let prevX, prevZ, prevYaw, lastPose
  function recordKey() {
    return [settingsKey, trial.mode, weather(), +prefs.auto, +prefs.abs, +prefs.tc].join('.')
  }
  function refresh() {
    const best = read(recordKey())
    configure(trial, weather(), prefs, Number.isFinite(best) ? best : null)
  }
  function paused(value) {
    pause.hidden = !value
    keys.clear()
    if (value) el.resume.focus()
    else document.activeElement?.blur()
  }
  function reset(mode = trial?.mode ?? 'brake') {
    trial = newTrial(mode)
    acc = keySteer = heading = look = 0
    prevX = prevYaw = 0
    prevZ = trial.car.z
    recorded = false
    lastPose = null
    paused(false)
    markers(mode)
    refresh()
    light.invalidate()
    draw(trial, usePad, prefs)
  }
  function enter() {
    if (trial || !$('loading').hidden || $('instructions').open) return
    rig.clear()
    rig.stop()
    garage.display(porsche, preferences().colorFor(porsche))
    document.body.classList.add('driving')
    root.hidden = false
    reset()
  }
  function exit() {
    paused(false)
    trial = null
    root.hidden = true
    document.body.classList.remove('driving')
    markers(null)
    garage.pose()
    restore()
    rig.preset(0, false)
    light.invalidate()
    monitor.reset()
  }
  function toggleMode() {
    reset(trial.mode === 'brake' ? 'slalom' : 'brake')
  }
  function toggle(key) {
    prefs[key] = !prefs[key]
    save(settingsKey, prefs)
    if (key !== 'roof') {
      // Start fresh so that a result never mixes driver-assist settings.
      reset()
      paused(true)
      el[key].focus()
    }
  }
  $('testDrive').onclick = enter
  el.resume.onclick = () => paused(false)
  el.driveMenu.onclick = () => paused(true)
  el.leave.onclick = exit
  el.restart.onclick = () => reset()
  el.switchTest.onclick = el.other.onclick = toggleMode
  for (const setting of ['auto', 'abs', 'tc']) {
    el[setting].onclick = () => toggle(setting)
    el[setting].title = 'Изменение начнёт новую попытку'
  }
  function act(code) {
    if (code === 'KeyQ' || code === 'Escape') return paused(pause.hidden)
    if (code === 'KeyR') return reset()
    if (code === 'F3') return monitor.toggle()
    if (!pause.hidden) {
      if (code === 'ArrowUp' || code === 'ArrowDown') moveFocus(code === 'ArrowUp')
      return
    }
    const s = trial.car
    if (code === 'KeyV') shift(s, s.gear < 0 ? 1 : -1)
    if (code === 'KeyC') toggle('roof')
    if (!prefs.auto && s.gear > 0) {
      if (code === 'KeyX') shift(s, s.gear - 1)
      if (code === 'KeyE') shift(s, s.gear + 1)
    }
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (!trial) {
        if (e.code === 'KeyT' && !e.repeat) enter()
        return
      }
      e.stopImmediatePropagation()
      if ((e.code === 'Enter' || e.code === 'Space') && e.target.matches?.('button:focus-visible'))
        return
      if (e.code === 'Enter' && pause.hidden) {
        $('fullscreen').click()
        return
      }
      if (e.code === 'Tab') return
      e.preventDefault()
      usePad = false
      if (!e.repeat) act(e.code)
      if (pause.hidden) keys.add(e.code)
    },
    true,
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  const blur = () => {
    if (trial) paused(true)
  }
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur()
  })
  window.addEventListener('gamepaddisconnected', () => {
    if (usePad) blur()
  })
  function moveFocus(up) {
    const menu = [...pause.querySelectorAll('button')]
    const i = Math.max(0, menu.indexOf(document.activeElement))
    menu[(i + (up ? -1 : 1) + menu.length) % menu.length].focus()
  }
  function poll(pad) {
    const buttons = pad?.buttons.map((b) => b.pressed) ?? []
    const old = previousButtons
    previousButtons = buttons
    const hit = (i) => buttons[i] && !old[i]
    if (!pad) return
    if (buttons.some(Boolean) || Math.abs(axis(pad.axes[0])) > 0.01) usePad = true
    if (!trial) {
      if (hit(9)) enter()
      return
    }
    if (hit(9) || hit(1)) return act('KeyQ')
    if (!pause.hidden) {
      if (hit(12) || hit(13)) moveFocus(hit(12))
      if (hit(0)) (pause.querySelector('button:focus') ?? el.resume).click()
      return
    }
    for (const [i, code] of [
      [0, 'KeyC'],
      [3, 'KeyV'],
      [4, 'KeyX'],
      [5, 'KeyE'],
      [12, 'KeyR'],
    ])
      if (hit(i)) act(code)
    if (hit(14) || hit(15)) toggleMode()
  }
  function simulate(dt, pad) {
    const s = trial.car
    const button = (i) => pad?.buttons[i]?.value ?? 0
    const held = (a, b) => Number(keys.has(a) || keys.has(b))
    const turn = held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight')
    const input = {
      ...prefs,
      wet: { day: 0, sunset: 0.5, rain: 1 }[weather()],
      gas: Math.max(held('KeyW', 'ArrowUp'), button(7)),
      brake: Math.max(held('KeyS', 'ArrowDown'), button(6)),
      handbrake: keys.has('Space') || button(2) > 0.5,
    }
    const stick = -axis(pad?.axes[0])
    acc += dt
    while (acc >= STEP) {
      // A key is binary. Limit only its rack request, never yaw or velocity.
      const reach = Math.min(1, (Math.atan(24 / (s.u * s.u + 40)) + 0.045) / 0.565)
      const change = STEP * reach * (turn && turn * keySteer >= 0 ? 4.1 : 8)
      keySteer += clamp(turn * reach - keySteer, -change, change)
      input.steer = Math.abs(stick) > Math.abs(keySteer) ? stick : keySteer
      prevX = s.x
      prevZ = s.z
      prevYaw = s.yaw
      stepTrial(trial, input)
      acc -= STEP
    }
    if (!recorded && trial.result !== null) {
      recorded = true
      const best = read(recordKey())
      if (!Number.isFinite(best) || best > trial.result) save(recordKey(), trial.result)
      refresh()
    }
  }
  function present(dt, pad) {
    const s = trial.car,
      t = acc / STEP
    const angle = prevYaw + (s.yaw - prevYaw) * t
    const x = prevX + (s.x - prevX) * t + offset * Math.sin(angle)
    const z = prevZ + (s.z - prevZ) * t + offset * Math.cos(angle)
    const speed = Math.min(1, Math.abs(s.u) / 56)
    heading += (angle - heading) * (1 - Math.exp(-11 * dt))
    look += (-axis(pad?.axes[2]) * 2.75 - look) * (1 - Math.exp(-9 * dt))
    const yaw = (prefs.roof ? angle : heading) + look
    const d = prefs.roof ? 0 : 7.5 + 0.45 * speed
    draw(trial, usePad, prefs)
    const pose = [
      x,
      z,
      angle,
      yaw,
      s.roll,
      s.pitch,
      s.steer,
      s.brake > 0.02,
      prefs.roof,
      ...s.wheels.map((w) => w.spin),
    ]
    if (lastPose && pose.every((v, i) => v === lastPose[i])) return false
    lastPose = pose
    garage.pose(s, x, z, angle)
    camera.position.set(
      clamp(x - d * Math.sin(yaw), -8.28, 8.52),
      prefs.roof ? 1.52 : 2.17,
      clamp(z - d * Math.cos(yaw), -336.5, 155.5),
    )
    camera.lookAt(x + 7 * Math.sin(yaw), prefs.roof ? 1.03 : 0.19, z + 7 * Math.cos(yaw))
    camera.fov = (prefs.roof ? 62 : 53) + speed * 7
    camera.updateProjectionMatrix()
    light.moved()
    return true
  }
  return {
    get active() {
      return !!trial
    },
    resize() {
      lastPose = null
    },
    update(dt) {
      const pad = controller()
      poll(pad)
      if (!trial) return false
      if (pause.hidden) simulate(dt, pad)
      return present(pause.hidden ? dt : 0, pad)
    },
  }
}
