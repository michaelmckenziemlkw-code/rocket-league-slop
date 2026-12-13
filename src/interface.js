import {
  createElement,
  Gauge,
  CarFront,
  Keyboard,
  SlidersHorizontal,
  Volume2,
  Activity,
  RefreshCw,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  Sun,
  Sunset,
  CloudRain,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Orbit,
  Move3d,
  Camera,
  X,
  Download,
  RotateCcw,
  ArrowDownToLine,
  ArrowUpToLine,
} from 'lucide'
import { views } from './camera.js'
import { cars, finishes, preferences } from './garage.js'

const icons = {
  Gauge,
  CarFront,
  Keyboard,
  SlidersHorizontal,
  Volume2,
  Activity,
  RefreshCw,
  Eye,
  EyeOff,
  Maximize,
  Minimize,
  Sun,
  Sunset,
  CloudRain,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Orbit,
  Move3d,
  Camera,
  X,
  Download,
  RotateCcw,
  ArrowDownToLine,
  ArrowUpToLine,
}
const $ = (id) => document.getElementById(id)
const all = (q) => [...document.querySelectorAll(q)]
let notice
export function toast(message) {
  clearTimeout(notice)
  $('toast').textContent = message
  $('toast').hidden = false
  notice = setTimeout(() => ($('toast').hidden = true), 2400)
}
export function cameraState({ selected, flight, orbit, focal }) {
  $('current').textContent = String(selected + 1).padStart(2, '0')
  $('angle').textContent = flight ? 'Свободная камера' : views[selected][0]
  $('fly').setAttribute('aria-pressed', flight)
  $('pad').hidden = !flight
  $('orbit').setAttribute('aria-pressed', orbit)
  $('fov').value = focal
  showLens()
}
function showLens() {
  for (const id of ['fov', 'aperture', 'exposure']) {
    const el = $(id)
    const suffix = { fov: '°', aperture: '%', exposure: ' EV' }[id]
    el.labels[0].querySelector('output').textContent = el.value + suffix
  }
}
function icon(b, name) {
  b.querySelector('svg')?.remove()
  b.prepend(createElement(icons[name]))
  b.setAttribute('aria-label', b.title.split('  ·')[0])
}
function pressed(list, condition) {
  list.forEach((b, i) => b.setAttribute('aria-pressed', condition(b, i)))
}
export function bindUI({ rig, weather, changeSky, choose, lens, download, monitor }) {
  all('[data-icon]').forEach((b) => icon(b, b.dataset.icon))
  // A mouse click must not redirect the next Space / Enter shortcut to the
  // previous button. Preserve normal focus and activation for keyboard users.
  document.addEventListener('click', (event) => {
    if (event.detail > 0) event.target.closest('button')?.blur()
  })
  const dialog = $('instructions')
  const studio = $('studio')
  let timer
  function reveal() {
    $('show').style.opacity = 1
    $('view').classList.remove('clean')
    clearTimeout(timer)
    timer = setTimeout(() => {
      $('show').style.opacity = 0
      if ($('hud').hidden) $('view').classList.add('clean')
    }, 1700)
  }
  function toggleHud() {
    $('hud').hidden = !$('hud').hidden
    $('show').hidden = !$('hud').hidden
    reveal()
  }
  function graphics(open = $('graphics').hidden) {
    if (open) {
      studio.hidden = true
      garage(false)
    }
    $('graphics').hidden = !open
    $('graphicsButton').setAttribute('aria-expanded', open)
  }
  $('graphicsButton').onclick = () => graphics()
  $('exitGraphics').onclick = () => graphics(false)
  function garage(open = $('garage').hidden) {
    if (open) {
      studio.hidden = true
      graphics(false)
    }
    $('garage').hidden = !open
    $('garageButton').setAttribute('aria-expanded', open)
  }
  $('garageButton').onclick = () => garage()
  $('exitGarage').onclick = () => garage(false)
  if ($('licenses')) {
    $('credits').href = URL.createObjectURL(
      new Blob([$('licenses').textContent], { type: 'text/plain;charset=utf-8' }),
    )
  }
  function photo() {
    garage(false)
    graphics(false)
    studio.hidden = !studio.hidden
    if (!studio.hidden) rig.stop()
  }
  function help() {
    rig.clear()
    dialog.showModal()
  }
  function full() {
    try {
      const action = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      action.catch(() => toast('Браузер запретил полноэкранный режим'))
    } catch {
      toast('Полноэкранный режим недоступен')
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const active = !!document.fullscreenElement
    $('fullscreen').title =
      (active ? 'Выйти из полноэкранного режима' : 'На весь экран') + '  ·  Enter'
    icon($('fullscreen'), active ? 'Minimize' : 'Maximize')
  })
  $('fullscreen').onclick = full
  $('help').onclick = help
  $('dismiss').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    const rect = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom)
    )
      dialog.close()
  }
  $('photo').onclick = photo
  $('close').onclick = photo
  $('hide').onclick = $('show').onclick = toggleHud
  window.addEventListener('pointermove', reveal)
  $('view').ondblclick = toggleHud
  $('prev').onclick = () => rig.next(-1)
  $('next').onclick = () => rig.next(1)
  $('fly').onclick = rig.toggleFlight
  $('orbit').onclick = rig.toggleOrbit
  const skies = all('[data-sky]')
  const skyState = (key) => pressed(skies, (b) => b.dataset.sky === key)
  skyState(weather)
  skies.forEach(
    (b) =>
      (b.onclick = () => {
        if (b.getAttribute('aria-pressed') === 'true') return
        changeSky(b.dataset.sky)
        skyState(b.dataset.sky)
      }),
  )
  const selection = preferences()
  function refreshCar() {
    const { active, finish } = selection
    choose(active, finish)
    $('finishName').textContent = $('garageFinish').textContent = finishes[finish][0]
    pressed(all('#cars button'), (_, i) => cars[i] === active)
    pressed(all('.swatch'), (b) => Number(b.dataset.finish) === finish)
  }
  function paint(index) {
    selection.select(selection.active, index)
    refreshCar()
  }
  for (const car of cars) {
    const button = document.createElement('button')
    button.textContent = car.name
    const series = document.createElement('small')
    series.textContent = car.series
    button.append(series)
    button.onclick = () => {
      selection.select(car)
      refreshCar()
    }
    $('cars').append(button)
  }
  for (const palette of [$('colors'), $('garageColors')]) {
    finishes.forEach(([label, hex], i) => {
      const b = document.createElement('button')
      b.style.setProperty('--paint', '#' + hex.toString(16).padStart(6, '0'))
      b.className = 'swatch'
      b.dataset.finish = i
      b.title = label
      b.setAttribute('aria-label', label)
      b.onclick = () => paint(i)
      palette.appendChild(b)
    })
  }
  refreshCar()
  function changeLens() {
    showLens()
    lens(Number($('exposure').value), Number($('aperture').value) / 100)
  }
  $('fov').oninput = (e) => {
    rig.fov(Number(e.target.value))
    showLens()
  }
  $('exposure').oninput = $('aperture').oninput = changeLens
  $('reset').onclick = () => {
    $('exposure').value = 0
    $('aperture').value = 17
    rig.preset(0, false)
    paint(selection.active.finish)
    changeLens()
  }
  changeLens()
  $('download').onclick = download
  for (const button of all('[data-key]')) {
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId)
      rig.button(button.dataset.key, true)
    }
    button.onlostpointercapture = () => rig.button(button.dataset.key, false)
  }
  const shortcuts = {
    ArrowLeft: () => rig.next(-1),
    ArrowRight: () => rig.next(1),
    Enter: full,
    KeyF: rig.toggleFlight,
    KeyH: toggleHud,
    KeyP: photo,
    KeyG: graphics,
    KeyB: garage,
    F3: monitor.toggle,
    Space: rig.toggleOrbit,
    Slash: help,
  }
  window.addEventListener('keydown', (e) => {
    if (!$('loading').hidden || dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape') {
      if ($('hud').hidden) toggleHud()
      else if (!$('garage').hidden) garage(false)
      else if (!$('graphics').hidden) graphics(false)
      else if (!studio.hidden) photo()
      else if (rig.free) rig.toggleFlight()
      else rig.stop()
      return
    }
    if (e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return
    if (
      e.target.tagName === 'BUTTON' &&
      (e.code === 'Enter' || e.code === 'Space') &&
      e.target.matches(':focus-visible')
    )
      return
    if (shortcuts[e.code]) {
      e.preventDefault()
      if (e.repeat) return
      if ($('hud').hidden && ['KeyG', 'KeyB', 'KeyP'].includes(e.code)) {
        toggleHud()
        if (e.code === 'KeyG') return graphics(true)
        if (e.code === 'KeyB') return garage(true)
        studio.hidden = true
      }
      shortcuts[e.code]()
    } else if (/^Digit[1-6]$/.test(e.code) && !e.repeat) rig.preset(Number(e.code.slice(-1)) - 1)
    else rig.button(e.code, true)
  })
  window.addEventListener('keyup', (e) => rig.button(e.code, false))
}
