import { sectorCamera } from './sector.js'
import { createClock } from './clock.js'
import { cars, preferences } from '../garage.js'
import { shift } from './gt3.js'
import { axis, steering, pedal } from './controls.js'
import { newTrial, stepTrial, offset, modes, onPad } from './trial.js'
import { motion } from './motion.js'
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
function controller() {
  try {
    return [...navigator.getGamepads()].find((p) => p?.mapping === 'standard')
  } catch {
    return null
  }
}

export function session({ audio, garage, rig, camera, light, weather, restore, markers, monitor }) {
  const { root, el, pause, configure, update: draw } = instruments()
  const porsche = cars.find((c) => c.id === 'gt3')
  const saved = read(settingsKey)
  const prefs = {
    auto: saved?.auto !== false,
    tc: saved?.tc !== false,
    abs: saved?.abs !== false,
    roof: !!saved?.roof,
    side: !!saved?.side,
    direct: saved?.direct === true,
    mode: modes.includes(saved?.mode) ? saved.mode : 'spa',
  }
  const keys = new Set()
  let trial,
    clock,
    rack,
    heading,
    look,
    recorded,
    previousButtons = [],
    usePad = false
  let animation, lastPose
  function recordKey() {
    return [
      settingsKey,
      '050',
      trial.mode,
      weather(),
      +prefs.auto,
      +prefs.abs,
      +prefs.tc,
      +prefs.direct,
    ].join('.')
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
  function reset(mode = prefs.mode) {
    if (prefs.mode !== mode) {
      prefs.mode = mode
      save(settingsKey, prefs)
    }
    trial = newTrial(mode)
    audio.reset(trial.car)
    clock = createClock()
    rack = heading = look = 0
    animation = motion(trial.car)
    recorded = false
    lastPose = null
    paused(false)
    markers(mode)
    refresh()
    light.invalidate()
    draw(trial, usePad, prefs)
  }
  function enter() {
    if (audio.editing || trial || !$('loading').hidden || $('instructions').open) return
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
  function nextMode(direction) {
    reset(modes[(modes.indexOf(trial.mode) + direction + modes.length) % modes.length])
  }
  function toggle(key) {
    prefs[key] = !prefs[key]
    save(settingsKey, prefs)
    // Start fresh so that a result never mixes driver-assist settings.
    reset()
    paused(true)
    el[key].focus()
  }
  $('testDrive').onclick = enter
  el.driveSound.onclick = audio.open
  el.resume.onclick = () => paused(false)
  el.driveMenu.onclick = () => paused(true)
  el.leave.onclick = exit
  el.restart.onclick = () => reset()
  for (const button of root.querySelectorAll('[data-trial]')) {
    button.onclick = () => reset(button.dataset.trial)
  }
  for (const setting of ['auto', 'abs', 'tc', 'direct']) {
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
    if (code === 'KeyT') return nextMode(1)
    if (code === 'KeyZ' && trial.mode === 'bumps') trial.slow = !trial.slow
    if (code === 'KeyV') shift(s, s.gear < 0 ? 1 : -1)
    if (code === 'KeyC') {
      if (trial.mode === 'bumps' && !prefs.roof && !prefs.side) prefs.side = true
      else {
        prefs.side = false
        prefs.roof = !prefs.roof
      }
      save(settingsKey, prefs)
    }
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
    const menu = [...pause.querySelectorAll('button:not([hidden])')]
    const i = Math.max(0, menu.indexOf(document.activeElement))
    menu[(i + (up ? -1 : 1) + menu.length) % menu.length].focus()
  }
  function poll(pad) {
    const buttons = pad?.buttons.map((b) => b.pressed) ?? []
    const old = previousButtons
    previousButtons = buttons
    const hit = (i) => buttons[i] && !old[i]
    if (!pad) return
    if (audio.editing) return audio.controller(hit)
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
      [13, 'KeyZ'],
    ])
      if (hit(i)) act(code)
    if (hit(14) || hit(15)) nextMode(hit(14) ? -1 : 1)
  }
  function simulate(dt, pad) {
    const s = trial.car
    const button = (i) => pad?.buttons[i]?.value ?? 0
    const held = (a, b) => Number(keys.has(a) || keys.has(b))
    const turn = held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight')
    const input = {
      ...prefs,
      wet: { day: 0, sunset: 0.5, rain: 1 }[weather()],
      gas: Math.max(held('KeyW', 'ArrowUp'), pedal(button(7))),
      brake: Math.max(held('KeyS', 'ArrowDown'), pedal(button(6), true)),
      handbrake: keys.has('Space') || button(2) > 0.5,
    }
    const stick = -(pad?.axes[0] ?? 0)
    const steps = clock.advance(dt)
    for (let i = 0; i < steps; i++) {
      rack = steering(rack, turn, stick, s.u, prefs.direct)
      input.steer = rack
      animation.capture()
      stepTrial(trial, input)
      audio.step(trial)
    }
    if (!recorded && !trial.invalid && trial.result !== null) {
      recorded = true
      const best = read(recordKey())
      if (!Number.isFinite(best) || best > trial.result) save(recordKey(), trial.result)
      refresh()
    }
  }
  function present(dt, pad) {
    const s = animation.sample(clock.fraction)
    const angle = s.yaw
    const x = s.x + offset * Math.sin(angle)
    const z = s.z + offset * Math.cos(angle)
    const speed = Math.min(1, Math.abs(s.u) / 56)
    heading += (angle - heading) * (1 - Math.exp(-11 * dt))
    look += (-axis(pad?.axes[2]) * 2.75 - look) * (1 - Math.exp(-9 * dt))
    const side = trial.mode === 'bumps' && prefs.side
    const yaw = (prefs.roof ? angle : heading) + look + (side ? 1.19 : 0)
    const d = prefs.roof ? 0 : side ? 5.3 : 7.5 + 0.45 * speed
    draw(trial, usePad, prefs)
    audio.drive(trial, prefs, look, !pause.hidden)
    const pose = [
      x,
      z,
      angle,
      yaw,
      s.heave,
      s.roll,
      s.pitch,
      s.steer,
      s.brake > 0.02,
      prefs.roof,
      ...s.wheels.flatMap((w) => [w.spin, w.hub, w.road, w.steer, w.toe, w.inclination]),
    ]
    if (lastPose && pose.every((v, i) => v === lastPose[i])) return false
    lastPose = pose
    garage.pose(s, x, z, angle)
    if (trial.mode === 'spa') sectorCamera(camera, s, x, z, yaw, d)
    else {
      const free = onPad(trial.mode)
      camera.position.set(
        free ? x - d * Math.sin(yaw) : clamp(x - d * Math.sin(yaw), -8.28, 8.52),
        prefs.roof ? 1.52 + s.heave : side ? 0.81 : 2.17 + s.heave * 0.28,
        free ? z - d * Math.cos(yaw) : clamp(z - d * Math.cos(yaw), -336.5, 155.5),
      )
      if (free) {
        const r = Math.hypot(camera.position.x, camera.position.z)
        if (r > 96.8) {
          camera.position.x *= 96.8 / r
          camera.position.z *= 96.8 / r
        }
      }
      if (side) camera.lookAt(x, 0.52, z)
      else
        camera.lookAt(
          x + 7 * Math.sin(yaw),
          prefs.roof ? 1.03 + s.heave + 3 * s.pitch : 0.19,
          z + 7 * Math.cos(yaw),
        )
    }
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
      if (pause.hidden) simulate(trial.slow ? dt * 0.25 : dt, pad)
      return present(pause.hidden ? dt : 0, pad)
    },
  }
}
