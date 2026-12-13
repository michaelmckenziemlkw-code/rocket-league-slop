import uri from './bank.flac?inline'
import { decodeBank } from './buffers.js'
import { createMix, defaults } from './mix.js'
import { telemetry } from './telemetry.js'
import { STEP } from '../drive/spec.js'
import { toast } from '../interface.js'

const key = 'apex.genesis.audio.v1'
const $ = (id) => document.getElementById(id)
const labels = {
  master: 'Общая громкость',
  engine: 'Двигатель и трансмиссия',
  road: 'Шины, дорога и ветер',
  world: 'Окружение и погода',
}

function preferences() {
  const prefs = { ...defaults }
  try {
    const data = JSON.parse(localStorage.getItem(key))
    if (data) {
      prefs.muted = data.muted === true
      for (const name in labels)
        if (Number.isFinite(data[name])) prefs[name] = Math.max(0, Math.min(100, data[name]))
    }
  } catch {}
  return prefs
}

async function unpack() {
  const binary = atob(uri.slice(uri.indexOf(',') + 1))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return decodeBank(bytes.buffer)
}

export function sound(weather) {
  const prefs = preferences()
  const dialog = $('mixer')
  const tap = telemetry()
  let ctx,
    mix,
    failed = false,
    hidden = document.hidden,
    info = null
  const controls = []
  const status = $('soundStatus')
  function show() {
    $('mute').textContent = prefs.muted ? 'Включить звук' : 'Выключить звук'
    $('soundButton').classList.toggle('muted', prefs.muted || !prefs.master)
    status.textContent = failed
      ? 'Не удалось запустить звук в этом браузере'
      : prefs.muted
        ? 'Звук выключен'
        : !ctx || ctx.state !== 'running'
          ? 'Нажми клавишу или коснись экрана'
          : !mix
            ? 'Подготовка звука…'
            : 'Стерео · M — включить или выключить звук'
    for (const input of controls) {
      input.value = prefs[input.name]
      input.labels[0].querySelector('output').textContent = input.value + '%'
    }
  }
  function update() {
    if (!mix) return
    mix.update(info, weather(), prefs, hidden)
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
    } catch {}
    show()
    update()
  }
  function failure(e) {
    failed = true
    console.warn('Genesis audio unavailable', e)
    show()
  }
  // The hosted game uses plain HTTP, so the renderer uses native Web Audio
  // nodes only. No AudioWorklet, ScriptProcessor or per-sample JS callback.
  function unlock() {
    if (failed || prefs.muted || hidden || !$('loading').hidden) return
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' })
        ctx.onstatechange = show
        unpack()
          .then((bank) => {
            mix = createMix(ctx, bank)
            show()
            update()
          })
          .catch(failure)
      }
      if (ctx.state !== 'running') ctx.resume().catch(failure)
    } catch (e) {
      failure(e)
    }
  }
  function mute() {
    prefs.muted = !prefs.muted
    unlock()
    save()
    if (!dialog.open) toast(prefs.muted ? 'Звук выключен' : 'Звук включён')
  }
  for (const [name, title] of Object.entries(labels)) {
    const label = document.createElement('label')
    label.className = 'setting'
    label.textContent = title
    label.append(document.createElement('output'))
    const slider = document.createElement('input')
    slider.type = 'range'
    slider.id = label.htmlFor = 'volume-' + name
    slider.name = name
    slider.oninput = () => {
      prefs[name] = Number(slider.value)
      if (name === 'master' && prefs.master > 0) prefs.muted = false
      unlock()
      save()
    }
    $('soundLevels').append(label, slider)
    controls.push(slider)
  }
  function open() {
    unlock()
    dialog.showModal()
    controls[0].focus()
  }
  $('soundButton').onclick = open
  $('closeSound').onclick = () => dialog.close()
  $('mute').onclick = mute
  $('soundReset').onclick = () => {
    Object.assign(prefs, defaults)
    unlock()
    save()
  }
  show()
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('pointerup', unlock, { passive: true })
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || !$('loading').hidden) return
      if (e.code === 'KeyM') {
        if (!e.repeat) mute()
        e.stopImmediatePropagation()
        return
      }
      unlock()
      if (dialog.open) {
        e.stopImmediatePropagation()
        if (e.code === 'KeyQ') dialog.close()
      }
    },
    true,
  )
  function silence(value) {
    hidden = value
    update()
  }
  window.addEventListener('blur', () => silence(true))
  window.addEventListener('focus', () => silence(document.hidden))
  document.addEventListener('visibilitychange', () => silence(document.hidden))
  return {
    open,
    get editing() {
      return dialog.open
    },
    controller(hit) {
      const menu = [...controls, $('mute'), $('soundReset'), $('closeSound')]
      const i = Math.max(0, menu.indexOf(document.activeElement))
      if (hit(1) || hit(9)) dialog.close()
      else if (hit(12) || hit(13))
        menu[(i + (hit(12) ? -1 : 1) + menu.length) % menu.length].focus()
      else if (i < controls.length && (hit(14) || hit(15))) {
        const input = controls[i]
        input.value = Number(input.value) + (hit(14) ? -5 : 5)
        input.oninput()
      } else if (hit(0) && i >= controls.length) menu[i].click()
    },
    reset(s) {
      tap.reset(s)
      unlock()
      if (!prefs.muted && ctx?.state === 'suspended')
        toast('Для звука нажми клавишу или коснись экрана')
    },
    step(t) {
      if (mix) tap.step(t, STEP)
    },
    drive(t, prefs, look, paused) {
      info = tap.frame(t, prefs, look, paused)
      update()
    },
    garage(car, camera) {
      if (!mix) return
      if (car?.id === 'gt3') {
        const { x, y, z } = camera.position
        const distance = Math.max(1, Math.hypot(x, y, z + 1.85))
        info = {
          garage: true,
          near: Math.min(1, 3.8 / distance),
          pan: Math.max(-1, Math.min(1, (-x / distance) * 0.41)),
        }
      } else info = null
      update()
    },
  }
}
